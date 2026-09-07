"""Typed schemas for the Epoint payment-status response.

The status check endpoint (POST .../get-status) returns a JSON body whose
top-level ``status`` field is one of the Epoint payment statuses. The response
is validated here instead of passing raw provider dictionaries through the
application.
"""

import enum
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class EpointStatus(str, enum.Enum):
    NEW = "new"
    SUCCESS = "success"
    RETURNED = "returned"
    FAILED = "failed"
    ERROR = "error"
    SERVER_ERROR = "server_error"


class EpointStatusResponse(BaseModel):
    """Decoded/parsed Epoint payment status response (optional fields may be absent)."""

    model_config = ConfigDict(extra="ignore")

    status: EpointStatus
    order_id: str | None = None
    amount: Decimal | None = None
    transaction: str | None = None
    bank_transaction: str | None = None
    rrn: str | None = None
    operation_code: str | None = None
    bank_response: str | None = None
    code: str | None = None
    message: str | None = None
    trace_id: str | None = None