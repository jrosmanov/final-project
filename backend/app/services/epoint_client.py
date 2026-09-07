"""Epoint provider client.

Isolates Epoint-specific request preparation, signature logic, and HTTP
communication from the rest of the application:

    PaymentService
        ↓
    EpointClient
        ↓
    Epoint API

The client never touches the database. Payment-creation uses the official
Documented endpoint (POST https://epoint.az/api/1/request) with a
``application/x-www-form-urlencoded`` body of ``data`` + ``signature``.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

import httpx
from pydantic import ValidationError

from app.schemas.epoint_status import EpointStatusResponse
from app.services.epoint import (
    InvalidEpointSignature,
    decode_data,
    encode_data,
    generate_signature,
    verify_signature,
)

logger = logging.getLogger(__name__)

DEFAULT_EPOINT_API_URL = "https://epoint.az/api/1/request"
DEFAULT_EPOINT_STATUS_URL = "https://epoint.az/api/1/get-status"
DEFAULT_TIMEOUT_SECONDS = 30.0


class EpointError(Exception):
    """Base class for Epoint client errors."""


class EpointConnectionError(EpointError):
    """Raised when Epoint cannot be reached (network/timeout/HTTP error)."""


class EpointApiError(EpointError):
    """Raised when Epoint accepts the request but reports an application error."""

    def __init__(self, message: str, *, trace_id: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.trace_id = trace_id


class EpointInvalidResponseError(EpointError):
    """Raised when the Epoint response is malformed or missing expected fields."""


@dataclass(frozen=True)
class EpointPaymentResult:
    transaction_id: str
    redirect_url: str


class EpointClient:
    """Client for communication with the Epoint payment API."""

    def __init__(
        self,
        public_key: str,
        private_key: str,
        *,
        api_url: str = DEFAULT_EPOINT_API_URL,
        status_url: str = DEFAULT_EPOINT_STATUS_URL,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        self.public_key = public_key
        self.private_key = private_key
        self.api_url = api_url
        self.status_url = status_url
        self._transport = transport
        self._timeout = timeout

    @classmethod
    def from_settings(cls, settings: Any) -> "EpointClient":
        api_url = getattr(settings, "EPOINT_API_URL", DEFAULT_EPOINT_API_URL)
        status_url = getattr(settings, "EPOINT_STATUS_URL", DEFAULT_EPOINT_STATUS_URL)
        return cls(
            settings.EPOINT_PUBLIC_KEY,
            settings.EPOINT_PRIVATE_KEY,
            api_url=api_url,
            status_url=status_url,
        )

    def encode_payload(self, payload: dict[str, Any]) -> str:
        """Base64-encode ``payload`` into the Epoint ``data`` string."""
        return encode_data(payload)

    def sign_data(self, data: str) -> str:
        """Generate the Epoint signature for an encoded ``data`` string."""
        return generate_signature(data, self.private_key)

    def verify_signature(self, data: str, signature: str) -> bool:
        """Return True if ``signature`` is valid for ``data``."""
        return verify_signature(data, signature, self.private_key)

    def decode_data(self, data: str) -> dict[str, Any]:
        """Decode an Epoint ``data`` string into a dict."""
        return decode_data(data)

    def prepare_request(self, payload: dict[str, Any]) -> dict[str, str]:
        """Build the signed ``{"data": ..., "signature": ...}`` pair for a payload."""
        data = self.encode_payload(payload)
        signature = self.sign_data(data)
        return {"data": data, "signature": signature}

    def verify_callback(self, data: str, signature: str) -> dict[str, Any]:
        """Verify and decode an incoming Epoint callback payload.

        Returns the decoded payload when the signature is authentic, otherwise
        raises InvalidEpointSignature.
        """
        if not self.verify_signature(data, signature):
            raise InvalidEpointSignature("invalid Epoint signature")
        return self.decode_data(data)

    async def create_payment(
        self,
        *,
        amount: str,
        order_id: str,
        description: str,
        currency: str = "AZN",
        language: str = "az",
        success_redirect_url: str | None = None,
        error_redirect_url: str | None = None,
    ) -> EpointPaymentResult:
        """Create a payment at Epoint and return the redirect/transaction info.

        ``amount`` is the exact decimal string prepared by the caller (never
        trusted from the client). ``order_id`` must be unique per payment.
        """
        payload: dict[str, Any] = {
            "public_key": self.public_key,
            "amount": amount,
            "currency": currency,
            "language": language,
            "order_id": order_id,
            "description": description,
        }
        if success_redirect_url:
            payload["success_redirect_url"] = success_redirect_url
        if error_redirect_url:
            payload["error_redirect_url"] = error_redirect_url

        form_data = self.prepare_request(payload)
        logger.info("Creating Epoint payment for order_id=%s", order_id)

        try:
            response = await self._post_form(self.api_url, form_data)
        except httpx.TimeoutException as exc:
            raise EpointConnectionError("Epoint request timed out") from exc
        except httpx.HTTPError as exc:
            raise EpointConnectionError("Epoint request failed") from exc

        if response.status_code >= 400:
            raise EpointConnectionError(
                f"Epoint returned HTTP {response.status_code}"
            )

        body = self._parse_response_body(response, order_id)
        return self._parse_payment_response(body)

    async def get_payment_status(
        self, *, transaction_id: str
    ) -> EpointStatusResponse:
        """Query Epoint for the status of a payment transaction.

        Returns a validated EpointStatusResponse. Network/timeout/HTTP and
        malformed-response errors are converted to Epoint exceptions so the
        caller can distinguish "could not determine status" from a payment
        state reported by Epoint.
        """
        payload: dict[str, Any] = {
            "public_key": self.public_key,
            "transaction": transaction_id,
        }
        form_data = self.prepare_request(payload)
        logger.info("Checking Epoint status for transaction=%s", transaction_id)

        try:
            response = await self._post_form(self.status_url, form_data)
        except httpx.TimeoutException as exc:
            raise EpointConnectionError("Epoint status request timed out") from exc
        except httpx.HTTPError as exc:
            raise EpointConnectionError("Epoint status request failed") from exc

        if response.status_code >= 400:
            raise EpointConnectionError(
                f"Epoint status request returned HTTP {response.status_code}"
            )

        body = self._parse_response_body(response, transaction_id)
        return self._parse_status_response(body)

    async def _post_form(
        self, url: str, form_data: dict[str, str]
    ) -> httpx.Response:
        async with httpx.AsyncClient(
            transport=self._transport,
            timeout=self._timeout,
            follow_redirects=False,
        ) as client:
            return await client.post(
                url,
                data=form_data,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )

    def _parse_response_body(self, response: httpx.Response, order_id: str) -> dict[str, Any]:
        try:
            body = response.json()
        except ValueError:
            logger.warning("Invalid JSON response from Epoint for order_id=%s", order_id)
            raise EpointInvalidResponseError("Epoint returned invalid JSON") from None

        if not isinstance(body, dict):
            raise EpointInvalidResponseError("Epoint response is not an object")
        return body

    def _parse_payment_response(self, body: dict[str, Any]) -> EpointPaymentResult:
        status = body.get("status")
        trace_id = body.get("trace_id")

        if status == "success":
            redirect_url = body.get("redirect_url")
            transaction = body.get("transaction")
            if not redirect_url or not transaction:
                raise EpointInvalidResponseError(
                    "Epoint success response is missing redirect_url or transaction"
                )
            logger.info(
                "Epoint payment created (transaction=%s trace_id=%s)",
                transaction,
                trace_id,
            )
            return EpointPaymentResult(
                transaction_id=transaction, redirect_url=redirect_url
            )

        if status == "error":
            message = body.get("message") or "Epoint rejected the payment request"
            logger.warning(
                "Epoint reported an error (trace_id=%s): %s", trace_id, message
            )
            raise EpointApiError(message, trace_id=trace_id)

        raise EpointInvalidResponseError("Epoint response has an unexpected status")

    def _parse_status_response(self, body: dict[str, Any]) -> EpointStatusResponse:
        try:
            return EpointStatusResponse(**body)
        except ValidationError as exc:
            logger.warning("Epoint status response failed validation")
            raise EpointInvalidResponseError(
                "Epoint status response is invalid"
            ) from exc


def get_epoint_client() -> EpointClient:
    from app.config import settings

    return EpointClient.from_settings(settings)