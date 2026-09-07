"""Secure QR payload generation and verification for issued tickets.

The QR never contains a bare ticket ID or unsigned JSON. Each payload is:

    <base64url(json)>.<base64url(hmac_sha256(secret, base64url(json)))>

and carries the ticket ID, event ID, a payload version and an optional
expiration timestamp. Verification is constant-time (``hmac.compare_digest``).
The scanner/check-in system will consume ``verify_ticket_qr`` later.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
import uuid
from dataclasses import dataclass
from datetime import datetime

PAYLOAD_VERSION = 1


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii")


def _unb64url(value: str) -> bytes:
    return base64.urlsafe_b64decode(value.encode("ascii"))


class QRSecretNotConfiguredError(RuntimeError):
    """Raised when a QR is generated without a configured secret."""


@dataclass(frozen=True)
class VerifiedTicketQR:
    ticket_id: uuid.UUID
    event_id: uuid.UUID
    expires_at: int


def generate_ticket_qr_payload(
    *,
    ticket_id: uuid.UUID,
    event_id: uuid.UUID,
    secret: str,
    expires_at: datetime | None = None,
) -> str:
    """Return the compact signed QR payload string for a ticket."""
    if not secret:
        raise QRSecretNotConfiguredError("QR secret is not configured")

    exp = int(expires_at.timestamp()) if expires_at is not None else 0
    claims = {
        "v": PAYLOAD_VERSION,
        "tid": str(ticket_id),
        "eid": str(event_id),
        "exp": exp,
    }
    payload_b64 = _b64url(
        json.dumps(claims, separators=(",", ":")).encode("utf-8")
    )
    signature = hmac.new(
        secret.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256
    ).digest()
    return f"{payload_b64}.{_b64url(signature)}"


def verify_ticket_qr(
    payload: str,
    *,
    secret: str,
    expected_ticket_id: uuid.UUID | None = None,
    expected_event_id: uuid.UUID | None = None,
) -> VerifiedTicketQR | None:
    """Verify and decode a ticket QR payload.

    Returns a VerifiedTicketQR only when the payload is authentic, unexpired,
    and (if provided) matches the expected ticket/event IDs. Every failure
    (malformed, tampered, wrong secret, wrong IDs, expired) returns None.
    """
    if not secret or not isinstance(payload, str):
        return None

    if payload.count(".") != 1:
        return None
    payload_b64, _, signature_b64 = payload.partition(".")

    try:
        expected = hmac.new(
            secret.encode("utf-8"),
            payload_b64.encode("ascii"),
            hashlib.sha256,
        ).digest()
        received = _unb64url(signature_b64)
    except (ValueError, TypeError):
        return None
    if not hmac.compare_digest(expected, received):
        return None

    try:
        claims = json.loads(_unb64url(payload_b64))
    except (ValueError, TypeError):
        return None
    if not isinstance(claims, dict):
        return None
    if claims.get("v") != PAYLOAD_VERSION:
        return None

    try:
        ticket_id = uuid.UUID(claims["tid"])
        event_id = uuid.UUID(claims["eid"])
    except (KeyError, ValueError, TypeError):
        return None

    exp = claims.get("exp")
    if expected_ticket_id is not None and ticket_id != expected_ticket_id:
        return None
    if expected_event_id is not None and event_id != expected_event_id:
        return None
    if isinstance(exp, int) and exp and time.time() >= exp:
        return None

    return VerifiedTicketQR(
        ticket_id=ticket_id, event_id=event_id, expires_at=exp or 0
    )