from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class PaymentCreateRequest(BaseModel):
    """Payment creation payload.

    Two mutually exclusive sources are accepted:

    * **Legacy catalogue flow:** ``ticket_id`` references a Ticket in the
      local FastAPI catalogue; the price is read from that Ticket row.
    * **Express-originated flow:** Express is the source of truth for the
      ticket tier, so the authoritative ``unit_price`` is supplied and the
      final amount is computed server-side as ``unit_price * quantity``.

    A client-provided total amount is never accepted as authoritative.
    """

    model_config = ConfigDict(str_strip_whitespace=True)

    # Legacy FastAPI-catalogue order source.
    ticket_id: UUID | None = None

    # Express-originated order source (Express Event/TicketTier ids are
    # identifiers only; they are not database foreign keys here).
    external_event_id: str | None = Field(default=None, max_length=64)
    external_ticket_id: str | None = Field(default=None, max_length=64)
    event_name: str | None = Field(default=None, max_length=255)
    ticket_name: str | None = Field(default=None, max_length=255)
    customer_reference: str | None = Field(default=None, max_length=64)

    # Authoritative unit price for Express-originated payments.
    unit_price: Decimal | None = Field(
        default=None, gt=0, max_digits=12, decimal_places=2
    )
    currency: str | None = Field(default=None, min_length=3, max_length=8)

    quantity: int = Field(gt=0)
    customer_name: str = Field(min_length=1, max_length=255)
    customer_email: EmailStr

    @model_validator(mode="after")
    def _validate_price_source(self) -> "PaymentCreateRequest":
        if self.ticket_id is not None and self.unit_price is not None:
            raise ValueError(
                "ticket_id and unit_price are mutually exclusive price sources"
            )
        if self.ticket_id is None and self.unit_price is None:
            raise ValueError("either ticket_id or unit_price is required")
        return self


class PaymentCreateResponse(BaseModel):
    order_id: UUID
    payment_id: UUID
    payment_url: str | None


class PaymentStatusResponse(BaseModel):
    order_id: UUID
    order_status: str
    payment_id: UUID
    payment_status: str
    provider_status: str | None
    provider_transaction_id: str | None
    amount: Decimal
    reconciliation: str