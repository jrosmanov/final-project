from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class PaymentCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    ticket_id: UUID
    quantity: int = Field(gt=0)
    customer_name: str = Field(min_length=1, max_length=255)
    customer_email: EmailStr


class PaymentCreateResponse(BaseModel):
    order_id: UUID
    payment_id: UUID
    payment_url: str


class PaymentStatusResponse(BaseModel):
    order_id: UUID
    order_status: str
    payment_id: UUID
    payment_status: str
    provider_status: str | None
    provider_transaction_id: str | None
    amount: Decimal
    reconciliation: str