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
from sqlalchemy.orm import Session

from app.config import settings
from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentProvider, PaymentStatus
from app.models.ticket import Ticket
from app.schemas.epoint_callback import EpointCallbackData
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
        ticket_id: UUID,
        quantity: int,
        customer_name: str,
        customer_email: str,
    ) -> dict[str, object]:
        if quantity < 1:
            raise InvalidQuantityError("quantity must be positive")

        ticket = self.db.get(Ticket, ticket_id)
        if ticket is None:
            raise TicketNotFoundError(f"ticket {ticket_id} not found")

        amount = self._calculate_amount(ticket, quantity)

        order = Order(
            event_id=ticket.event_id,
            ticket_id=ticket.id,
            customer_name=customer_name,
            customer_email=customer_email,
            quantity=quantity,
            amount=amount,
            status=OrderStatus.PENDING,
        )
        self.db.add(order)
        self.db.flush()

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
            quantity,
            amount,
        )

        try:
            result = await self.epoint_client.create_payment(
                amount=str(amount),
                order_id=str(order.id),
                description=self._build_description(ticket, quantity),
                currency=settings.EPOINT_CURRENCY,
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

        return {
            "order_id": order.id,
            "payment_id": payment.id,
            "payment_url": payment.payment_url,
        }

    def _calculate_amount(self, ticket: Ticket, quantity: int) -> Decimal:
        if not isinstance(ticket.price, Decimal):
            return Decimal(str(ticket.price)) * quantity
        return ticket.price * quantity

    def _build_description(self, ticket: Ticket, quantity: int) -> str:
        return f"E-Bilet: {ticket.name} x{quantity}"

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