"""Epoint data encoding and signature helpers.

Implements the `data` + `signature` authentication mechanism from the official
Epoint documentation:

https://developer.epoint.az/en/authentication

Signing scheme (exactly as documented):

    data      = base64_encode(json_encode(payload))        # compact JSON
    signature = base64_encode(sha1(private_key + data + private_key, raw))

These primitives are kept independent of the ``EpointClient`` so the callback
handling implemented in a later task can reuse them directly.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
from typing import Any

from binascii import Error as BinasciiError


class InvalidEpointData(ValueError):
    """Raised when Epoint data cannot be encoded or decoded safely."""


class InvalidEpointSignature(ValueError):
    """Raised when an Epoint signature is malformed or invalid."""


def encode_data(payload: dict[str, Any]) -> str:
    """Encode a payload dict into Base64-encoded compact JSON (the Epoint `data`)."""
    json_string = json.dumps(payload, separators=(",", ":"))
    return base64.b64encode(json_string.encode("utf-8")).decode("ascii")


def decode_data(data: str) -> dict[str, Any]:
    """Decode Epoint `data` (Base64 JSON) back into a dict.

    Raises InvalidEpointData on malformed Base64, malformed JSON, or when the
    decoded value is not a JSON object. Corrupted data is never silently
    accepted.
    """
    if not isinstance(data, str):
        raise InvalidEpointData("Epoint data must be a string")

    try:
        json_bytes = base64.b64decode(data, validate=True)
    except (ValueError, BinasciiError):
        raise InvalidEpointData("malformed base64 data") from None

    try:
        payload = json.loads(json_bytes.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        raise InvalidEpointData("malformed JSON data") from None

    if not isinstance(payload, dict):
        raise InvalidEpointData("decoded Epoint data is not a JSON object")

    return payload


def generate_signature(data: str, private_key: str) -> str:
    """Generate the Epoint request signature for ``data``.

    ``data`` is the already-Base64-encoded request string. Returns the
    Base64-encoded raw SHA1 digest of ``private_key + data + private_key``.
    """
    signing_string = private_key + data + private_key
    digest = hashlib.sha1(signing_string.encode("utf-8")).digest()
    return base64.b64encode(digest).decode("ascii")


def verify_signature(data: str, signature: str, private_key: str) -> bool:
    """Return True only if ``signature`` is a valid Epoint signature for ``data``.

    The comparison is constant-time. Malformed or empty signatures return
    False instead of raising.
    """
    if not isinstance(data, str) or not isinstance(signature, str):
        return False
    if not signature:
        return False

    try:
        received = base64.b64decode(signature, validate=False)
    except (ValueError, BinasciiError):
        return False

    expected = base64.b64decode(generate_signature(data, private_key))
    return hmac.compare_digest(expected, received)