import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Form, Header, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_service_api_key
from app.database import get_db
from app.models.order import Order
from app.schemas.payment import (
    PaymentCreateRequest,
    PaymentCreateResponse,
    PaymentStatusResponse,
)
from app.schemas.ticket import TicketIssueResponse
from app.services.epoint import InvalidEpointData, InvalidEpointSignature
from app.services.epoint_client import (
    EpointApiError,
    EpointClient,
    EpointConnectionError,
    EpointInvalidResponseError,
    get_epoint_client,
)
from app.services.payment import (
    AmountMismatchError,
    CallbackValidationError,
    InvalidAmountError,
    InvalidQuantityError,
    OrderNotFoundError,
    PaymentNotFoundError,
    PaymentService,
    TicketNotFoundError,
)
from app.services.payment_reconciliation import PaymentReconciliationService
from app.services.ticket_issuance import (
    OrderNotPaidError,
    TicketIssuanceError,
    TicketIssuanceService,
    get_ticket_issuance,
)
from app.services.ticket_qr import QRSecretNotConfiguredError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/payments", tags=["payments"])


@router.post("", response_model=PaymentCreateResponse)
async def create_payment(
    payload: PaymentCreateRequest,
    db: Session = Depends(get_db),
    epoint_client: EpointClient = Depends(get_epoint_client),
    _auth: None = Depends(require_service_api_key),
    x_idempotency_key: Annotated[str | None, Header(max_length=64)] = None,
) -> dict[str, object]:
    """Create an Epoint payment for a catalogue Ticket or an Express tier.

    Protected by service-to-service authentication. ``X-Idempotency-Key`` is
    optional but recommended: Express uses its Registration id as the key so a
    retry returns the existing order instead of creating a new Epoint session.
    """
    service = PaymentService(db, epoint_client)
    try:
        return await service.create_payment(
            request=payload, idempotency_key=x_idempotency_key
        )
    except InvalidQuantityError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc
    except InvalidAmountError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc
    except TicketNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except (EpointApiError, EpointConnectionError, EpointInvalidResponseError) as exc:
        logger.warning("Payment creation failed via %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Payment provider is temporarily unavailable",
        ) from exc


@router.post("/epoint/callback")
def epoint_callback(
    data: str = Form(...),
    signature: str = Form(...),
    db: Session = Depends(get_db),
    epoint_client: EpointClient = Depends(get_epoint_client),
) -> Response:
    """Handle a server-to-server Epoint callback.

    The callback is the authoritative payment confirmation; browser redirects
    are never trusted.
    """
    service = PaymentService(db, epoint_client)
    try:
        result = service.process_callback(data, signature)
    except InvalidEpointSignature as exc:
        logger.warning("Rejecting callback with invalid signature")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid callback signature",
        ) from exc
    except InvalidEpointData as exc:
        logger.warning("Rejecting callback with undecodable data")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid callback data",
        ) from exc
    except CallbackValidationError as exc:
        logger.warning("Rejecting callback with invalid payload")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid callback payload",
        ) from exc
    except OrderNotFoundError as exc:
        logger.warning("Callback for unknown order: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        ) from exc
    except PaymentNotFoundError as exc:
        logger.warning("Callback for order without payment: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found"
        ) from exc
    except AmountMismatchError as exc:
        logger.warning("Callback amount mismatch: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Amount mismatch"
        ) from exc

    logger.info(
        "Callback processed: order=%s outcome=%s internal_status=%s epoint_status=%s",
        result.order_id,
        result.outcome,
        result.internal_status,
        result.epoint_status,
    )
    return Response(content="OK", media_type="text/plain")


@router.get("/{order_id}/status", response_model=PaymentStatusResponse)
async def payment_status(
    order_id: UUID,
    db: Session = Depends(get_db),
    epoint_client: EpointClient = Depends(get_epoint_client),
    _auth: None = Depends(require_service_api_key),
) -> PaymentStatusResponse:
    """Return the internal payment state and reconcile it against Epoint.

    The report is never taken from the browser; when a provider transaction ID
    exists the payment is reconciled using the same finalization logic as the
    callback. A temporary Epoint/network failure leaves the internal state
    unchanged (the payment is simply reported as-is).
    """
    service = PaymentService(db, epoint_client)
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        )
    try:
        payment = service.get_order_payment(order)
    except PaymentNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found"
        ) from exc

    reconciliation = PaymentReconciliationService(
        db, epoint_client, payment_service=service
    )
    result = await reconciliation.reconcile_payment(order, payment)

    logger.info(
        "Payment status order=%s internal=%s provider=%s outcome=%s",
        order.id,
        payment.status.value,
        result.provider_status,
        result.outcome,
    )
    return PaymentStatusResponse(
        order_id=order.id,
        order_status=order.status.value,
        payment_id=payment.id,
        payment_status=payment.status.value,
        provider_status=result.provider_status,
        provider_transaction_id=payment.provider_transaction_id,
        amount=payment.amount,
        reconciliation=result.outcome,
    )


@router.post("/{order_id}/issue-ticket", response_model=TicketIssueResponse)
def issue_ticket(
    order_id: UUID,
    issuance: TicketIssuanceService = Depends(get_ticket_issuance),
    _auth: None = Depends(require_service_api_key),
) -> TicketIssueResponse:
    """Issue ticket(s) for a paid order (idempotent, quantity-aware)."""
    from app.api.tickets import serialize_ticket

    try:
        tickets = issuance.issue_tickets_for_order(order_id)
    except OrderNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        ) from exc
    except OrderNotPaidError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Order is not paid"
        ) from exc
    except TicketIssuanceError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except QRSecretNotConfiguredError as exc:
        logger.error("Ticket issuance failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ticket issuance is not configured",
        ) from exc

    return TicketIssueResponse(
        order_id=order_id,
        tickets=[serialize_ticket(issuance.db, ticket) for ticket in tickets],
    )