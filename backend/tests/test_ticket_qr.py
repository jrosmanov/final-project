"""Tests for the secured ticket QR payload (HMAC-SHA256)."""

import hmac
import uuid

import pytest

from app.services.ticket_qr import (
    QRSecretNotConfiguredError,
    generate_ticket_qr_payload,
    verify_ticket_qr,
)

SECRET = "unit-test-qr-secret"
OTHER_SECRET = "another-secret"

TICKET_ID = uuid.uuid4()
EVENT_ID = uuid.uuid4()
OTHER_UUID = uuid.uuid4()


def make_payload(
    *,
    ticket_id=TICKET_ID,
    event_id=EVENT_ID,
    secret=SECRET,
    expires_at=None,
):
    return generate_ticket_qr_payload(
        ticket_id=ticket_id,
        event_id=event_id,
        secret=secret,
        expires_at=expires_at,
    )


def test_generates_and_verifies():
    payload = make_payload()
    verified = verify_ticket_qr(payload, secret=SECRET)

    assert verified is not None
    assert verified.ticket_id == TICKET_ID
    assert verified.event_id == EVENT_ID


def test_verification_enforces_ticket_ids():
    payload = make_payload()

    assert verify_ticket_qr(payload, secret=SECRET, expected_ticket_id=TICKET_ID) is not None
    assert verify_ticket_qr(payload, secret=SECRET, expected_ticket_id=OTHER_UUID) is None


def test_verification_enforces_event_ids():
    payload = make_payload()

    assert verify_ticket_qr(payload, secret=SECRET, expected_event_id=EVENT_ID) is not None
    assert verify_ticket_qr(payload, secret=SECRET, expected_event_id=OTHER_UUID) is None


def test_modified_payload_fails():
    payload = make_payload()

    # Flip a character that changes the signed content deterministically.
    base, dot, sig = payload.partition(".")
    changed = ("a" if base[0] != "a" else "b") + base[1:]
    assert verify_ticket_qr(f"{changed}.{sig}", secret=SECRET) is None


def test_modified_signature_fails():
    payload = make_payload()
    base, dot, sig = payload.partition(".")
    bad_sig = ("a" if sig[0] != "a" else "b") + sig[1:]
    assert verify_ticket_qr(f"{base}.{bad_sig}", secret=SECRET) is None


def test_wrong_secret_fails():
    payload = make_payload()
    assert verify_ticket_qr(payload, secret=OTHER_SECRET) is None


def test_malformed_payload_fails():
    for bad in ("", "no-separator", "a.b.c", "%%%", "x.y"):
        assert verify_ticket_qr(bad, secret=SECRET) is None


def test_non_object_json_fails():
    payload = make_payload()
    base, dot, sig = payload.partition(".")
    from app.services.ticket_qr import _b64url

    non_object = _b64url(b'"just a string"')
    assert verify_ticket_qr(f"{non_object}.{sig}", secret=SECRET) is None


def test_missing_secret_fails_safely():
    payload = make_payload()
    assert verify_ticket_qr(payload, secret="") is None


def test_generation_without_secret_raises():
    with pytest.raises(QRSecretNotConfiguredError):
        generate_ticket_qr_payload(
            ticket_id=TICKET_ID, event_id=EVENT_ID, secret=""
        )


def test_expired_payload_fails(monkeypatch):
    import app.services.ticket_qr as qr_mod
    from datetime import datetime, timezone

    now = datetime(2030, 1, 1, tzinfo=timezone.utc)
    expires = datetime(2029, 1, 1, tzinfo=timezone.utc)
    payload = make_payload(expires_at=expires)
    # treat the payload as expired: now is far in the future
    monkeypatch.setattr(qr_mod.time, "time", lambda: now.timestamp() + 10_000)

    assert verify_ticket_qr(payload, secret=SECRET) is None


def test_future_expiry_verifies(monkeypatch):
    import app.services.ticket_qr as qr_mod
    from datetime import datetime, timezone

    now = datetime(2026, 1, 1, tzinfo=timezone.utc)
    expires = datetime(2030, 1, 1, tzinfo=timezone.utc)
    payload = make_payload(expires_at=expires)
    monkeypatch.setattr(qr_mod.time, "time", lambda: now.timestamp())

    assert verify_ticket_qr(payload, secret=SECRET) is not None


def test_constant_time_comparison_used(monkeypatch):
    import app.services.ticket_qr as qr_mod

    calls = []
    real_compare = hmac.compare_digest

    def spy(a, b):
        calls.append(1)
        return real_compare(a, b)

    monkeypatch.setattr(qr_mod.hmac, "compare_digest", spy)

    payload = make_payload()
    verify_ticket_qr(payload, secret=SECRET)
    assert calls, "hmac.compare_digest must be used for signature verification"


def test_payload_is_deterministic():
    assert make_payload() == make_payload()


def test_payload_is_compact_and_structured():
    payload = make_payload()
    assert payload.count(".") == 1
    assert len(payload) < 200