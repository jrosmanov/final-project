"""Payment reconciliation service.

Recovers payments when the normal callback flow is delayed, lost, or
otherwise incomplete. It identifies PENDING Epoint payments that are due for a
check, asks Epoint for their status, validates the response, and drives the
same payment finalization/state machine used by callbacks.

The EpointClient owns all Epoint HTTP/signature details; this service owns
which payments to check and how to react.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.payment import Payment, PaymentProvider, PaymentStatus
from app.schemas.epoint_status import EpointStatusResponse
from app.services.epoint_client import (
    EpointClient,
    EpointConnectionError,
    EpointInvalidResponseError,
)
from app.services.payment import (
    AmountMismatchError,
    CallbackValidationError,
    PaymentService,
)

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ReconciliationResult:
    order_id: UUID
    payment_id: UUID
    transaction_id: str | None
    previous_status: str
    resulting_status: str
    outcome: str
    provider_status: str | None


class PaymentReconciliationService:
    def __init__(
        self,
        db: Session,
        epoint_client: EpointClient,
        payment_service: PaymentService | None = None,
    ) -> None:
        self.db = db
        self.epoint_client = epoint_client
        self.payment_service = payment_service or PaymentService(db, epoint_client)

    def find_reconcilable_payments(
        self, *, older_than: timedelta | None = None
    ) -> list[Payment]:
        """Find Epoint PENDING payments that are due for a status check.

        A payment is due when it has a provider transaction ID and was created
        before the window, and it has not been reconciled within the window.
        This bounds repeated Epoint queries instead of polling forever.
        """
        if older_than is None:
            older_than = timedelta(minutes=_reconciliation_window_minutes())
        cutoff = datetime.now(timezone.utc) - older_than

        payments = (
            self.db.query(Payment)
            .filter(
                Payment.provider == PaymentProvider.EPOINT,
                Payment.status == PaymentStatus.PENDING,
                Payment.provider_transaction_id.isnot(None),
                Payment.created_at <= cutoff,
                or_(
                    Payment.reconciled_at.is_(None),
                    Payment.reconciled_at <= cutoff,
                ),
            )
            .order_by(Payment.created_at.asc())
            .all()
        )
        return payments

    async def reconcile_pending(
        self, *, older_than: timedelta | None = None
    ) -> list[ReconciliationResult]:
        """Reconcile every due PENDING Epoint payment. Idempotent and safe."""
        payments = self.find_reconcilable_payments(older_than=older_than)
        results: list[ReconciliationResult] = []
        for payment in payments:
            order = self.db.get(Order, payment.order_id)
            if order is None:
                continue
            results.append(await self.reconcile_payment(order, payment))
        return results

    async def reconcile_payment(
        self, order: Order, payment: Payment
    ) -> ReconciliationResult:
        """Check one payment against Epoint and finalize it if due.

        A temporary Epoint/network failure leaves the payment unchanged
        (PENDING) so it can be retried later; it is never marked FAILED merely
        because the status could not be determined.
        """
        previous = payment.status.value
        transaction_id = payment.provider_transaction_id

        if payment.provider != PaymentProvider.EPOINT or not transaction_id:
            return ReconciliationResult(
                order_id=order.id,
                payment_id=payment.id,
                transaction_id=transaction_id,
                previous_status=previous,
                resulting_status=previous,
                outcome="skipped",
                provider_status=None,
            )

        try:
            provider = await self.epoint_client.get_payment_status(
                transaction_id=transaction_id
            )
        except EpointConnectionError as exc:
            logger.warning(
                "Epoint unavailable during reconciliation order=%s transaction=%s",
                order.id,
                transaction_id,
            )
            return ReconciliationResult(
                order_id=order.id,
                payment_id=payment.id,
                transaction_id=transaction_id,
                previous_status=previous,
                resulting_status=previous,
                outcome="unavailable",
                provider_status=None,
            )
        except EpointInvalidResponseError:
            logger.warning(
                "Invalid Epoint status response for order=%s transaction=%s",
                order.id,
                transaction_id,
            )
            return ReconciliationResult(
                order_id=order.id,
                payment_id=payment.id,
                transaction_id=transaction_id,
                previous_status=previous,
                resulting_status=previous,
                outcome="invalid_response",
                provider_status=None,
            )

        payment.reconciled_at = datetime.now(timezone.utc)

        outcome = self._validate_provider_response(order, payment, provider)
        if outcome is not None:
            self.db.commit()
            return ReconciliationResult(
                order_id=order.id,
                payment_id=payment.id,
                transaction_id=transaction_id,
                previous_status=previous,
                resulting_status=payment.status.value,
                outcome=outcome,
                provider_status=provider.status.value,
            )

        try:
            result = self.payment_service.finalize_from_provider(
                order,
                payment,
                epoint_status=provider.status.value,
                amount=provider.amount,
                transaction=provider.transaction,
                bank_transaction=provider.bank_transaction,
                rrn=provider.rrn,
            )
        except AmountMismatchError:
            self.db.commit()
            logger.warning(
                "Reconciliation amount mismatch order=%s expected=%s got=%s",
                order.id,
                payment.amount,
                provider.amount,
            )
            return ReconciliationResult(
                order_id=order.id,
                payment_id=payment.id,
                transaction_id=transaction_id,
                previous_status=previous,
                resulting_status=payment.status.value,
                outcome="amount_mismatch",
                provider_status=provider.status.value,
            )
        except CallbackValidationError:
            self.db.commit()
            return ReconciliationResult(
                order_id=order.id,
                payment_id=payment.id,
                transaction_id=transaction_id,
                previous_status=previous,
                resulting_status=payment.status.value,
                outcome="validation_error",
                provider_status=provider.status.value,
            )

        # Persist reconciled_at even when the state machine was a no-op.
        self.db.commit()

        logger.info(
            "Reconciliation order=%s outcome=%s previous=%s resulting=%s "
            "transaction=%s epoint=%s",
            order.id,
            result.outcome,
            previous,
            result.internal_status,
            transaction_id,
            provider.status.value,
        )
        return ReconciliationResult(
            order_id=order.id,
            payment_id=payment.id,
            transaction_id=transaction_id,
            previous_status=previous,
            resulting_status=result.internal_status,
            outcome=result.outcome,
            provider_status=provider.status.value,
        )

    def _validate_provider_response(
        self,
        order: Order,
        payment: Payment,
        provider: EpointStatusResponse,
    ) -> str | None:
        """Return an outcome string when the provider response must be rejected,
        or None when it is safe to pass to the finalization logic."""
        if provider.order_id is not None and str(order.id) != provider.order_id:
            logger.warning(
                "Reconciliation order mismatch order=%s provider_order_id=%s",
                order.id,
                provider.order_id,
            )
            return "order_mismatch"

        if (
            provider.transaction is not None
            and provider.transaction != payment.provider_transaction_id
        ):
            logger.warning(
                "Reconciliation transaction mismatch order=%s expected=%s got=%s",
                order.id,
                payment.provider_transaction_id,
                provider.transaction,
            )
            return "transaction_mismatch"

        return None


def _reconciliation_window_minutes() -> int:
    from app.config import settings

    return max(1, int(getattr(settings, "RECONCILIATION_PENDING_MINUTES", 5)))