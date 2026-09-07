"""Tests for EpointClient.get_payment_status against a fake transport."""

import pytest

from app.services.epoint import generate_signature
from app.services.epoint_client import (
    EpointClient,
    EpointConnectionError,
    EpointInvalidResponseError,
)
from tests.conftest import (
    TEST_PRIVATE_KEY,
    TEST_PUBLIC_KEY,
    FakeEpointTransport,
)

TRANSACTION = "te_0000000001"

STATUS_SUCCESS = {
    "status": "success",
    "order_id": "some-order",
    "amount": "50.00",
    "transaction": TRANSACTION,
    "bank_transaction": "bt_bank000001",
    "rrn": "123456789012",
    "operation_code": "100",
    "trace_id": "tr_1",
}


def make_client(transport) -> EpointClient:
    return EpointClient(
        public_key=TEST_PUBLIC_KEY,
        private_key=TEST_PRIVATE_KEY,
        api_url="https://epoint.test/api/1/request",
        status_url="https://epoint.test/api/1/get-status",
        transport=transport,
    )


@pytest.mark.anyio
async def test_status_request_payload_is_signed_and_correct():
    transport = FakeEpointTransport(body=STATUS_SUCCESS)
    client = make_client(transport)

    await client.get_payment_status(transaction_id=TRANSACTION)

    assert transport.payloads == [
        {"public_key": TEST_PUBLIC_KEY, "transaction": TRANSACTION}
    ]
    assert len(transport.signatures) == 1
    expected = generate_signature(transport.datas[0], TEST_PRIVATE_KEY)
    assert transport.signatures[0] == expected


@pytest.mark.anyio
async def test_successful_response_parsed():
    transport = FakeEpointTransport(body=STATUS_SUCCESS)
    client = make_client(transport)

    result = await client.get_payment_status(transaction_id=TRANSACTION)

    assert result.status.value == "success"
    assert result.amount == 50  # Decimal("50.00")
    assert result.transaction == TRANSACTION
    assert result.bank_transaction == "bt_bank000001"
    assert result.rrn == "123456789012"
    assert result.order_id == "some-order"


@pytest.mark.anyio
async def test_provider_error_status_is_reported_not_raised():
    transport = FakeEpointTransport(body={"status": "error", "message": "nope"})
    client = make_client(transport)

    result = await client.get_payment_status(transaction_id=TRANSACTION)
    assert result.status.value == "error"


@pytest.mark.anyio
@pytest.mark.parametrize("scenario", ["network", "timeout", "http500"])
async def test_connection_errors_raise_controlled_exception(scenario):
    transport = FakeEpointTransport(scenario=scenario)
    client = make_client(transport)

    with pytest.raises(EpointConnectionError):
        await client.get_payment_status(transaction_id=TRANSACTION)


@pytest.mark.anyio
async def test_malformed_json_raises():
    transport = FakeEpointTransport(scenario="malformed")
    client = make_client(transport)

    with pytest.raises(EpointInvalidResponseError):
        await client.get_payment_status(transaction_id=TRANSACTION)


@pytest.mark.anyio
async def test_invalid_status_value_rejected():
    transport = FakeEpointTransport(body={"status": "mystery"})
    client = make_client(transport)

    with pytest.raises(EpointInvalidResponseError):
        await client.get_payment_status(transaction_id=TRANSACTION)


@pytest.mark.anyio
async def test_invalid_amount_rejected():
    transport = FakeEpointTransport(
        body={"status": "success", "amount": "not-a-decimal"}
    )
    client = make_client(transport)

    with pytest.raises(EpointInvalidResponseError):
        await client.get_payment_status(transaction_id=TRANSACTION)