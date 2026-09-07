"""Schemas for parsing the Epoint callback payload.

Epoint sends a form POST with ``data`` (Base64 JSON) and ``signature``. After
the signature is verified and the data decoded to a dict, it is validated
against ``EpointCallbackData``.
"""

import enum
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class EpointCallbackStatus(str, enum.Enum):
    NEW = "new"
    SUCCESS = "success"
    RETURNED = "returned"
    FAILED = "failed"
    ERROR = "error"
    SERVER_ERROR = "server_error"


class EpointCallbackData(BaseModel):
    """Decoded Epoint callback payload (all optional fields may be absent)."""

    model_config = ConfigDict(extra="ignore")

    order_id: str
    status: EpointCallbackStatus

    amount: Decimal | None = None
    currency: str | None = None
    transaction: str | None = None
    bank_transaction: str | None = None
    bank_response: str | None = None
    operation_code: str | None = None
    rrn: str | None = None
    card_name: str | None = None
    card_mask: str | None = None
    code: str | None = None
    message: str | None = None
    trace_id: str | None = None