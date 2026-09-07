"""Unit tests for the Epoint data/signature helpers.

Test credentials come from the public Epoint developer documentation example
(https://developer.epoint.az/en/authentication). No real credentials are used.
"""

from types import SimpleNamespace
import base64

import pytest

from app.services.epoint import (
    InvalidEpointData,
    InvalidEpointSignature,
    decode_data,
    encode_data,
    generate_signature,
    verify_signature,
)
from app.services.epoint_client import EpointClient

# Official example credentials/values from the Epoint docs.
PUBLIC_KEY = "i000000001"
PRIVATE_KEY = "d3hjsl38sd8kdfhbcea0be04eafde9e8e2bad2fb092d"
OTHER_PRIVATE_KEY = "8f16220a82ec9e1c0d3b4d5e7f90123a456b7890"

DOCS_PAYLOAD = {
    "public_key": "i000000001",
    "amount": "30.75",
    "currency": "AZN",
    "description": "test payment",
    "order_id": "1",
}
DOCS_DATA = (
    "eyJwdWJsaWNfa2V5IjoiaTAwMDAwMDAwMSIsImFtb3VudCI6IjMwLjc1IiwiY"
    "3VycmVuY3kiOiJBWk4iLCJkZXNjcmlwdGlvbiI6InRlc3QgcGF5bWVudCIsIm"
    "9yZGVyX2lkIjoiMSJ9"
)
DOCS_SIGNATURE = "a76GNudqblZtV8qF199hctA+cG0="


@pytest.fixture()
def client() -> EpointClient:
    return EpointClient(PUBLIC_KEY, PRIVATE_KEY)


# --- Official documentation example --------------------------------------


def test_encode_data_matches_docs_example():
    assert encode_data(DOCS_PAYLOAD) == DOCS_DATA


def test_generate_signature_matches_docs_example():
    assert generate_signature(DOCS_DATA, PRIVATE_KEY) == DOCS_SIGNATURE


def test_decode_data_matches_docs_example():
    assert decode_data(DOCS_DATA) == DOCS_PAYLOAD


def test_verify_docs_signature():
    assert verify_signature(DOCS_DATA, DOCS_SIGNATURE, PRIVATE_KEY) is True


# --- Signature validity ----------------------------------------------------


def test_verify_signature_invalid_when_character_changed():
    tampered = "b76GNudqblZtV8qF199hctA+cG0="
    assert verify_signature(DOCS_DATA, tampered, PRIVATE_KEY) is False


def test_verify_signature_invalid_when_data_modified():
    original = encode_data({"amount": "10.00"})
    signature = generate_signature(original, PRIVATE_KEY)
    assert verify_signature(original, signature, PRIVATE_KEY) is True

    modified = encode_data({"amount": "1000.00"})
    assert verify_signature(modified, signature, PRIVATE_KEY) is False


def test_verify_signature_invalid_with_different_private_key():
    assert (
        verify_signature(DOCS_DATA, DOCS_SIGNATURE, OTHER_PRIVATE_KEY)
        is False
    )


def test_verify_signature_rejects_malformed_signature():
    assert verify_signature(DOCS_DATA, "###not-base64###", PRIVATE_KEY) is False


def test_verify_signature_rejects_empty_signature():
    assert verify_signature(DOCS_DATA, "", PRIVATE_KEY) is False


def test_verify_signature_rejects_wrong_types():
    assert verify_signature(DOCS_DATA, 12345, PRIVATE_KEY) is False
    assert verify_signature(b"not-str", DOCS_SIGNATURE, PRIVATE_KEY) is False


# --- Encod/decoding -------------------------------------------------------


def test_encode_data_is_compact_json():
    decoded_json = base64.b64decode(
        encode_data(DOCS_PAYLOAD)
    ).decode()
    assert '": "' not in decoded_json
    assert '", "' not in decoded_json


def test_decode_data_round_trip():
    payload = {"order_id": "42", "amount": "99.99", "nested": {"a": 1}}
    assert decode_data(encode_data(payload)) == payload


def test_decode_data_rejects_malformed_base64():
    with pytest.raises(InvalidEpointData):
        decode_data("!!!not-valid-base64!!!")


def test_decode_data_rejects_malformed_json():
    garbage = base64.b64encode(b"this is not json").decode()
    with pytest.raises(InvalidEpointData):
        decode_data(garbage)


def test_decode_data_rejects_non_object_json():
    for raw in (b'"just a string"', b"[1, 2, 3]", b"null"):
        encoded = base64.b64encode(raw).decode()
        with pytest.raises(InvalidEpointData):
            decode_data(encoded)


def test_unicode_round_trip():
    payload = {
        "description": "Bilet - Əli, Şəki",
        "customer": "Məmmədov",
        "amount": "12.50",
    }
    data = encode_data(payload)
    signature = generate_signature(data, PRIVATE_KEY)

    assert decode_data(data) == payload
    assert verify_signature(data, signature, PRIVATE_KEY) is True


# --- Determinism ----------------------------------------------------------


def test_signature_is_deterministic():
    data = encode_data(DOCS_PAYLOAD)
    first = generate_signature(data, PRIVATE_KEY)
    second = generate_signature(data, PRIVATE_KEY)
    assert first == second


def test_signature_is_bound_to_encoded_data():
    payload1 = encode_data({"amount": "10.00"})
    payload2 = encode_data({"amount": "10.00"})
    assert payload1 == payload2
    assert generate_signature(payload1, PRIVATE_KEY) == generate_signature(
        payload2, PRIVATE_KEY
    )


# --- EpointClient ---------------------------------------------------------


def test_client_prepare_request(client):
    request = client.prepare_request(DOCS_PAYLOAD)

    assert set(request) == {"data", "signature"}
    assert decode_data(request["data"]) == DOCS_PAYLOAD
    assert verify_signature(request["data"], request["signature"], PRIVATE_KEY)


def test_client_verify_signature(client):
    assert client.verify_signature(DOCS_DATA, DOCS_SIGNATURE) is True
    assert client.verify_signature(DOCS_DATA, "bogus") is False


def test_client_verify_callback_valid(client):
    data = encode_data({"order_id": "7", "status": "success", "amount": "10.00"})
    signature = client.sign_data(data)

    result = client.verify_callback(data, signature)
    assert result == {"order_id": "7", "status": "success", "amount": "10.00"}


def test_client_verify_callback_rejects_invalid_signature(client):
    data = encode_data({"order_id": "7", "status": "success"})
    with pytest.raises(InvalidEpointSignature):
        client.verify_callback(data, "invalid-signature")


def test_client_from_settings():
    fake_settings = SimpleNamespace(
        EPOINT_PUBLIC_KEY=PUBLIC_KEY, EPOINT_PRIVATE_KEY=PRIVATE_KEY
    )
    built = EpointClient.from_settings(fake_settings)

    assert built.public_key == PUBLIC_KEY
    assert built.private_key == PRIVATE_KEY
    request = built.prepare_request(DOCS_PAYLOAD)
    assert verify_signature(request["data"], request["signature"], PRIVATE_KEY)