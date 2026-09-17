"""Application payment business logic.

Owns the database/business side of payment creation and callback
finalization. Epoint-specific communication and signature handling stay in the
EpointClient; this service never talks to Epoint directly except through the
client.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentProvider, PaymentStatus
from app.models.ticket import Ticket
from app.schemas.epoint_callback import EpointCallbackData
from app.schemas.payment import PaymentCreateRequest
from app.services.epoint import InvalidEpointData, InvalidEpointSignature
from app.services.epoint_client import (
    EpointApiError,
    EpointClient,
    EpointError,
)

logger = logging.getLogger(__name__)


class PaymentServiceError(Exception):
    """Base class for payment service errors."""


class TicketNotFoundError(PaymentServiceError):
    pass


class InvalidQuantityError(PaymentServiceError):
    pass


class InvalidAmountError(PaymentServiceError):
    """The resolved order amount is not a positive payable amount.

    Raised instead of ever sending a zero/negative amount to Epoint, which
    would let a paid order be created for free.
    """


class CallbackError(PaymentServiceError):
    """Base class for callback processing errors."""


class CallbackValidationError(CallbackError):
    pass


class OrderNotFoundError(CallbackError):
    pass


class PaymentNotFoundError(CallbackError):
    pass


class AmountMismatchError(CallbackError):
    pass


#: Epoint status value -> desired internal payment status.
#: ``new`` maps to None because it is not a final state (still PENDING).
TARGET_STATUS = {
    "success": PaymentStatus.PAID,
    "returned": PaymentStatus.REFUNDED,
    "failed": PaymentStatus.FAILED,
    "error": PaymentStatus.FAILED,
    "server_error": PaymentStatus.FAILED,
    "new": None,
}

#: Allowed source states for each finalization transition.
ALLOWED_SOURCES = {
    PaymentStatus.PAID: {PaymentStatus.PENDING, PaymentStatus.FAILED},
    PaymentStatus.FAILED: {PaymentStatus.PENDING},
    PaymentStatus.REFUNDED: {PaymentStatus.PAID},
}


@dataclass(frozen=True)
class CallbackResult:
    order_id: UUID
    payment_id: UUID
    outcome: str  # "finalized" | "duplicate" | "noop" | "conflict_ignored"
    internal_status: str
    epoint_status: str


class PaymentService:
    def __init__(self, db: Session, epoint_client: EpointClient) -> None:
        self.db = db
        self.epoint_client = epoint_client

    # --- Payment creation --------------------------------------------------

    async def create_payment(
        self,
        *,
        request: PaymentCreateRequest,
        idempotency_key: str | None = None,
    ) -> dict[str, object]:
        """Create an Order + Epoint Payment and return the redirect info.

        Idempotent when ``idempotency_key`` is supplied: a previously created
        order with the same key is returned as-is instead of creating a new
        Epoint session. The key must be persisted so idempotency survives
        restarts.
        """
        if request.quantity < 1:
            raise InvalidQuantityError("quantity must be positive")

        if idempotency_key:
            existing = self._find_order_by_idempotency_key(idempotency_key)
            if existing is not None:
                logger.info(
                    "Idempotent replay order=%s key=%s",
                    existing.id,
                    idempotency_key,
                )
                return self._order_response(existing)

        if request.ticket_id is not None:
            order_kwargs, amount, ticket_name = self._catalogue_sources(request)
        else:
            order_kwargs, amount, ticket_name = self._express_sources(request)

        # Safety net: a real Epoint order must never be created for a
        # non-positive amount. This protects both flows even if a caller or a
        # catalogue row resolves the price incorrectly to 0.
        if not amount.is_finite() or amount <= 0:
            raise InvalidAmountError("order amount must be positive")

        order = Order(
            status=OrderStatus.PENDING,
            quantity=request.quantity,
            amount=amount,
            customer_name=request.customer_name,
            customer_email=request.customer_email,
            idempotency_key=idempotency_key,
            **order_kwargs,
        )
        self.db.add(order)
        replay = self._flush_or_replay(order, idempotency_key)
        if replay is not None:
            return self._order_response(replay)

        payment = Payment(
            order_id=order.id,
            provider=PaymentProvider.EPOINT,
            status=PaymentStatus.PENDING,
            amount=amount,
        )
        self.db.add(payment)
        self.db.flush()

        logger.info(
            "Payment creation attempt: order=%s quantity=%s amount=%s",
            order.id,
            request.quantity,
            amount,
        )

        try:
            result = await self.epoint_client.create_payment(
                amount=str(amount),
                order_id=str(order.id),
                description=self._build_description(
                    ticket_name=ticket_name,
                    event_name=order.event_name,
                    quantity=request.quantity,
                ),
                currency=order.currency,
                language=settings.EPOINT_LANGUAGE,
                success_redirect_url=self._render_redirect_url(
                    settings.EPOINT_SUCCESS_REDIRECT_URL, order.id
                ),
                error_redirect_url=self._render_redirect_url(
                    settings.EPOINT_ERROR_REDIRECT_URL, order.id
                ),
            )
        except EpointApiError as exc:
            payment.status = PaymentStatus.FAILED
            self.db.commit()
            logger.warning(
                "Epoint rejected payment creation for order=%s trace_id=%s",
                order.id,
                exc.trace_id,
            )
            raise
        except EpointError as exc:
            self.db.rollback()
            logger.warning("Epoint payment creation failed for order=%s", order.id)
            raise

        payment.provider_transaction_id = result.transaction_id
        payment.payment_url = result.redirect_url
        self.db.commit()
        self.db.refresh(payment)

        logger.info(
            "Epoint payment created: order=%s payment=%s transaction=%s",
            order.id,
            payment.id,
            result.transaction_id,
        )

        return self._order_response(order)

    def _catalogue_sources(
        self, request: PaymentCreateRequest
    ) -> tuple[dict[str, object], Decimal, str]:
        """Price/order data for the legacy FastAPI-catalogue flow.

        Price and identity come from the local Ticket row; ``unit_price`` is
        intentionally left NULL because the price source lives in the
        catalogue, not in an Express price snapshot.
        """
        ticket = self.db.get(Ticket, request.ticket_id)
        if ticket is None:
            raise TicketNotFoundError(f"ticket {request.ticket_id} not found")
        unit_price = self._as_decimal(ticket.price)
        amount = self._calculate_amount(unit_price, request.quantity)
        kwargs: dict[str, object] = {
            "event_id": ticket.event_id,
            "ticket_id": ticket.id,
            "currency": settings.EPOINT_CURRENCY,
        }
        return kwargs, amount, ticket.name

    def _express_sources(
        self, request: PaymentCreateRequest
    ) -> tuple[dict[str, object], Decimal, str]:
        """Price/order data for the Express-originated flow.

        Express is the source of truth for the ticket tier: FastAPI must NOT
        read the price from its own Ticket table, and must not trust a
        client-supplied total amount.
        """
        assert request.unit_price is not None  # enforced by the schema
        unit_price = request.unit_price
        amount = self._calculate_amount(unit_price, request.quantity)
        kwargs: dict[str, object] = {
            "external_event_id": request.external_event_id,
            "external_ticket_id": request.external_ticket_id,
            "event_name": request.event_name,
            "ticket_name": request.ticket_name,
            "customer_reference": request.customer_reference,
            "unit_price": unit_price,
            "currency": request.currency or settings.EPOINT_CURRENCY,
        }
        return kwargs, amount, request.ticket_name or "ticket"

    def _flush_or_replay(
        self, order: Order, idempotency_key: str | None
    ) -> Order | None:
        """Flush the order row, or return the winner on a duplicate-key race.

        Two concurrent requests with the same idempotency key both pass the
        earlier lookup, then one wins the unique insert. The loser hits
        IntegrityError here and is answered with the winner's order instead of
        a 500. Returns ``None`` when this request committed its own row.
        """
        try:
            self.db.flush()
        except IntegrityError:
            self.db.rollback()
            existing = self._find_order_by_idempotency_key(idempotency_key)
            if existing is None:
                raise
            logger.info(
                "Idempotent replay after insert race order=%s key=%s",
                existing.id,
                idempotency_key,
            )
            return existing
        return None

    def _find_order_by_idempotency_key(self, key: str) -> Order | None:
        return (
            self.db.query(Order)
            .filter(Order.idempotency_key == key)
            .first()
        )

    def _order_response(self, order: Order) -> dict[str, object]:
        payment = self._find_payment(order)
        return {
            "order_id": order.id,
            "payment_id": payment.id,
            "payment_url": payment.payment_url,
        }

    @staticmethod
    def _as_decimal(value: Decimal | float | str | None) -> Decimal:
        if isinstance(value, Decimal):
            return value
        return Decimal(str(value))

    @staticmethod
    def _calculate_amount(unit_price: Decimal, quantity: int) -> Decimal:
        return unit_price * quantity

    @staticmethod
    def _build_description(
        *,
        ticket_name: str,
        event_name: str | None,
        quantity: int,
    ) -> str:
        if event_name:
            return f"{event_name}: {ticket_name} x{quantity}"
        return f"E-Bilet: {ticket_name} x{quantity}"

    def _render_redirect_url(self, template: str | None, order_id: UUID) -> str | None:
        if not template:
            return None
        return template.replace("{order_id}", str(order_id))

    # --- Callback processing ----------------------------------------------

    def process_callback(self, data: str, signature: str) -> CallbackResult:
        """Verify, decode and safely finalize an Epoint callback.

        Signature verification is delegated to the EpointClient (Piece 2
        primitives). No database state is changed before the signature and
        payload have been validated.
        """
        if not self.epoint_client.verify_signature(data, signature):
            raise InvalidEpointSignature("invalid Epoint callback signature")

        decoded = self.epoint_client.decode_data(data)
        return self._process_decoded_callback(decoded)

    def _process_decoded_callback(self, decoded: dict[str, object]) -> CallbackResult:
        try:
            payload = EpointCallbackData(**decoded)
        except ValidationError as exc:
            logger.warning("Rejecting callback with invalid payload")
            raise CallbackValidationError("invalid Epoint callback payload") from exc

        order = self._find_order(payload.order_id)
        payment = self._find_payment(order)

        return self.finalize_from_provider(
            order,
            payment,
            epoint_status=payload.status.value,
            amount=payload.amount,
            transaction=payload.transaction,
            bank_transaction=payload.bank_transaction,
            rrn=payload.rrn,
        )

    def finalize_from_provider(
        self,
        order: Order,
        payment: Payment,
        *,
        epoint_status: str,
        amount: Decimal | None,
        transaction: str | None,
        bank_transaction: str | None,
        rrn: str | None,
    ) -> CallbackResult:
        """Shared provider-status finalization used by callbacks and reconciliation.

        Validates the amount for successful events, then applies the single
        idempotent state machine. Never creates Orders or Payments.
        """
        if epoint_status == "success":
            self._validate_amount(payment, amount)
        return self._apply_transition(
            order,
            payment,
            epoint_status=epoint_status,
            provider_transaction=transaction,
            bank_transaction=bank_transaction,
            rrn=rrn,
        )

    def _find_order(self, order_id: str) -> Order:
        try:
            order_uuid = UUID(order_id)
        except ValueError:
            raise OrderNotFoundError(f"order {order_id} not found") from None

        order = self.db.get(Order, order_uuid)
        if order is None:
            raise OrderNotFoundError(f"order {order_id} not found")
        return order

    def get_order_payment(self, order: Order) -> Payment:
        """Return the EPOINT payment for an order, or raise PaymentNotFoundError."""
        return self._find_payment(order)

    def _find_payment(self, order: Order) -> Payment:
        payment = (
            self.db.query(Payment)
            .filter(
                Payment.order_id == order.id,
                Payment.provider == PaymentProvider.EPOINT,
            )
            .order_by(Payment.created_at.desc())
            .with_for_update()
            .first()
        )
        if payment is None:
            raise PaymentNotFoundError(f"no EPOINT payment for order {order.id}")
        return payment

    def _validate_amount(self, payment: Payment, amount: Decimal | None) -> None:
        if amount is None:
            raise CallbackValidationError("successful payment is missing amount")
        if amount != payment.amount:
            logger.warning(
                "Amount mismatch for order=%s expected=%s got=%s",
                payment.order_id,
                payment.amount,
                amount,
            )
            raise AmountMismatchError(
                f"amount mismatch: expected {payment.amount}, got {amount}"
            )

    def _apply_transition(
        self,
        order: Order,
        payment: Payment,
        *,
        epoint_status: str,
        provider_transaction: str | None,
        bank_transaction: str | None,
        rrn: str | None,
    ) -> CallbackResult:
        current = payment.status
        target = TARGET_STATUS.get(epoint_status)

        if target is None:
            # "new" is not a final event; payment stays PENDING.
            logger.info(
                "Provider status %s for order=%s is non-final",
                epoint_status,
                order.id,
            )
            return CallbackResult(
                order_id=order.id,
                payment_id=payment.id,
                outcome="noop",
                internal_status=current.value,
                epoint_status=epoint_status,
            )

        if target == current:
            logger.info(
                "Duplicate provider status %s for order=%s (already %s)",
                epoint_status,
                order.id,
                current.value,
            )
            return CallbackResult(
                order_id=order.id,
                payment_id=payment.id,
                outcome="duplicate",
                internal_status=current.value,
                epoint_status=epoint_status,
            )

        if current not in ALLOWED_SOURCES[target]:
            logger.warning(
                "Conflicting provider status for order=%s: epoint=%s but payment "
                "is %s; state protected",
                order.id,
                epoint_status,
                current.value,
            )
            return CallbackResult(
                order_id=order.id,
                payment_id=payment.id,
                outcome="conflict_ignored",
                internal_status=current.value,
                epoint_status=epoint_status,
            )

        self._finalize(
            order,
            payment,
            target,
            provider_transaction=provider_transaction,
            bank_transaction=bank_transaction,
            rrn=rrn,
        )
        try:
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        self.db.refresh(payment)

        logger.info(
            "Provider status finalized order=%s: epoint=%s -> internal=%s transaction=%s",
            order.id,
            epoint_status,
            target.value,
            payment.provider_transaction_id,
        )
        return CallbackResult(
            order_id=order.id,
            payment_id=payment.id,
            outcome="finalized",
            internal_status=target.value,
            epoint_status=epoint_status,
        )

    def _finalize(
        self,
        order: Order,
        payment: Payment,
        target: PaymentStatus,
        *,
        provider_transaction: str | None,
        bank_transaction: str | None,
        rrn: str | None,
    ) -> None:
        if target == PaymentStatus.PAID:
            payment.status = PaymentStatus.PAID
            payment.paid_at = datetime.now(timezone.utc)
            payment.provider_transaction_id = (
                provider_transaction or payment.provider_transaction_id
            )
            payment.bank_transaction_id = bank_transaction
            payment.rrn = rrn
            order.status = OrderStatus.PAID
        elif target == PaymentStatus.FAILED:
            payment.status = PaymentStatus.FAILED
            order.status = OrderStatus.FAILED
        elif target == PaymentStatus.REFUNDED:
            payment.status = PaymentStatus.REFUNDED
            order.status = OrderStatus.REFUNDED