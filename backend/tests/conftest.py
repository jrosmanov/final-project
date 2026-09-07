import os

os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:uzik2007@localhost:5432/e_bilet_test",
)
os.environ.setdefault("QR_SECRET", "test-qr-secret")
os.environ.setdefault("TICKET_STORAGE_DIR", "storage/tickets")
os.environ.setdefault("PAYMENT_SERVICE_API_KEY", "test-service-api-key")

import json
from collections.abc import Generator
from urllib.parse import parse_qs

import httpx
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker
from starlette.testclient import TestClient

from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.models import Event, Ticket
from app.services.epoint import decode_data
from app.services.epoint_client import EpointClient, get_epoint_client

TEST_PUBLIC_KEY = "i000000001"
TEST_PRIVATE_KEY = "test-private-key-for-unit-tests"
TEST_SERVICE_API_KEY = "test-service-api-key"
FAKE_REDIRECT_URL = "https://bank.gateway.example/pay"
FAKE_TRANSACTION = "te_test_0000000001"

# Internal payment endpoints require service-to-service auth. Baked into the
# API client fixtures (callback/health stay unauthenticated).
SERVICE_AUTH_HEADERS = {"Authorization": f"Bearer {TEST_SERVICE_API_KEY}"}


class FakeEpointTransport(httpx.AsyncBaseTransport):
    """In-process httpx transport returning canned Epoint responses.

    ``scenario`` controls behaviour:
      * "success"  -> HTTP 200 with status success + redirect_url + transaction
      * "error"    -> HTTP 200 with status error + message
      * "invalid"  -> HTTP 200 with unexpected JSON body
      * "malformed"-> HTTP 200 with non-JSON body
      * "http500"  -> HTTP 500
      * "timeout"  -> raise httpx.TimeoutException
      * "network"  -> raise httpx.ConnectError
    """

    def __init__(
        self,
        scenario: str = "success",
        message: str | None = None,
        body: dict | None = None,
    ) -> None:
        self.scenario = scenario
        self.message = message or "invalid request"
        self.body = body
        self.datas: list[str] = []
        self.signatures: list[str] = []
        self.payloads: list[dict] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        fields = parse_qs(request.content.decode("utf-8", "replace"))
        if "data" in fields:
            self.datas.append(fields["data"][0])
            self.payloads.append(decode_data(fields["data"][0]))
        if "signature" in fields:
            self.signatures.append(fields["signature"][0])

        if self.scenario == "timeout":
            raise httpx.TimeoutException("Request timed out", request=request)
        if self.scenario == "network":
            raise httpx.ConnectError("Connection failed", request=request)

        if self.scenario == "http500":
            raw = json.dumps({"status": "error", "trace_id": "x"}).encode()
            return httpx.Response(500, content=raw, request=request)

        if self.scenario == "malformed":
            return httpx.Response(200, content=b"not json at all", request=request)

        if self.body is not None:
            return httpx.Response(
                200, content=json.dumps(self.body).encode(), request=request
            )

        if self.scenario == "success":
            payload = {
                "status": "success",
                "redirect_url": FAKE_REDIRECT_URL,
                "transaction": FAKE_TRANSACTION,
                "trace_id": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
            }
        elif self.scenario == "error":
            payload = {
                "status": "error",
                "message": self.message,
                "trace_id": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
            }
        else:  # invalid
            payload = {"status": "success"}  # missing redirect_url/transaction

        return httpx.Response(200, content=json.dumps(payload).encode(), request=request)


@pytest.fixture(scope="session")
def session_factory() -> sessionmaker:
    engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
    Base.metadata.drop_all(engine)
    # Postgres enum types survive DROP TABLE, so drop them explicitly to keep
    # the test schema in sync with the model (e.g. new enum values).
    with engine.begin() as conn:
        conn.execute(text("DROP TYPE IF EXISTS payment_status CASCADE"))
        conn.execute(text("DROP TYPE IF EXISTS order_status CASCADE"))
        conn.execute(text("DROP TYPE IF EXISTS payment_provider CASCADE"))
        conn.execute(text("DROP TYPE IF EXISTS issued_ticket_status CASCADE"))
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    engine.dispose()
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def clean_tables(session_factory):
    """Remove any rows written by the previous test to keep tests isolated.

    Runs before each test (table contents are emptied at that point), so a
    failing test cannot leak data into the next one. Depends on
    ``session_factory`` so the tables already exist when truncating.
    """
    engine = create_engine(settings.DATABASE_URL)
    try:
        with engine.begin() as conn:
            conn.execute(
                text("TRUNCATE payments, orders, tickets, events, issued_tickets CASCADE")
            )
    finally:
        engine.dispose()


@pytest.fixture()
def db(session_factory: sessionmaker) -> Generator[Session, None, None]:
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


def _get_db_override(session_factory: sessionmaker):
    def _dependency() -> Generator[Session, None, None]:
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    return _dependency


def _epoint_client_with_keys() -> EpointClient:
    return EpointClient(
        public_key=TEST_PUBLIC_KEY,
        private_key=TEST_PRIVATE_KEY,
        api_url="https://epoint.test/api/1/request",
        status_url="https://epoint.test/api/1/get-status",
    )


@pytest.fixture()
def callback_client(session_factory):
    """TestClient with DB + Epoint deps overridden using the test keys.

    Used for the callback endpoint, which verifies signatures locally and does
    not make any outbound Epoint call.
    """
    app.dependency_overrides[get_db] = _get_db_override(session_factory)
    app.dependency_overrides[get_epoint_client] = _epoint_client_with_keys
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture()
def make_api_client(session_factory):
    """Build a TestClient whose DB + Epoint dependencies are overridden.

    Usage: ``client = make_api_client("success")``. ``scenario`` selects the
    canned Epoint response produced by the fake transport.
    """
    clients = []

    def _make(scenario: str = "success") -> TestClient:
        app.dependency_overrides[get_db] = _get_db_override(session_factory)
        transport = FakeEpointTransport(scenario)
        client_epoint = EpointClient(
            public_key=TEST_PUBLIC_KEY,
            private_key=TEST_PRIVATE_KEY,
            api_url="https://epoint.test/api/1/request",
            status_url="https://epoint.test/api/1/get-status",
            transport=transport,
        )
        app.dependency_overrides[get_epoint_client] = lambda: client_epoint
        tc = TestClient(app, headers=SERVICE_AUTH_HEADERS)
        tc.epoint_transport = transport
        clients.append(tc)
        return tc

    yield _make
    for tc in clients:
        tc.close()
    app.dependency_overrides.clear()


@pytest.fixture()
def status_client(session_factory):
    """TestClient whose Epoint client returns a canned status response body.

    ``make(body)`` configures the fake transport to return ``body`` for the
    status request (and records the outgoing signed request on
    ``tc.epoint_transport``).
    """
    clients = []

    def _make(body: dict | None) -> TestClient:
        app.dependency_overrides[get_db] = _get_db_override(session_factory)
        transport = FakeEpointTransport(body=body)
        client_epoint = EpointClient(
            public_key=TEST_PUBLIC_KEY,
            private_key=TEST_PRIVATE_KEY,
            api_url="https://epoint.test/api/1/request",
            status_url="https://epoint.test/api/1/get-status",
            transport=transport,
        )
        app.dependency_overrides[get_epoint_client] = lambda: client_epoint
        tc = TestClient(app, headers=SERVICE_AUTH_HEADERS)
        tc.epoint_transport = transport
        clients.append(tc)
        return tc

    yield _make
    for tc in clients:
        tc.close()
    app.dependency_overrides.clear()


@pytest.fixture()
def ticket_client(session_factory, tmp_path):
    """TestClient with DB + ticket storage overrides.

    Issuance/retrieval run against a temp storage dir; the QR secret comes from
    the test environment (QR_SECRET). The storage is attached to the client as
    ``tc.ticket_storage``.
    """
    from app.services.ticket_storage import get_ticket_storage, TicketStorage

    storage = TicketStorage(tmp_path / "tickets")
    app.dependency_overrides[get_db] = _get_db_override(session_factory)
    app.dependency_overrides[get_ticket_storage] = lambda: storage
    tc = TestClient(app, headers=SERVICE_AUTH_HEADERS)
    tc.ticket_storage = storage
    yield tc
    app.dependency_overrides.clear()


def seed_ticket(
    db: Session,
    *,
    event_name: str = "Test Event",
    ticket_name: str = "Standard",
    price: str = "25.00",
) -> Ticket:
    event = Event(name=event_name)
    ticket = Ticket(name=ticket_name, price=price)
    event.tickets.append(ticket)
    db.add(event)
    db.commit()
    db.refresh(ticket)
    return ticket


def seed_order_and_payment(
    db: Session,
    *,
    amount: str = "50.00",
    quantity: int = 2,
    order_status: str = "PENDING",
    payment_status: str = "PENDING",
    transaction: str | None = "te_0000000001",
) -> tuple[object, object]:
    """Create an Order + EPOINT Payment pair tied to a fresh ticket."""
    from app.models.order import Order, OrderStatus
    from app.models.payment import Payment, PaymentProvider, PaymentStatus

    ticket = seed_ticket(db)
    order = Order(
        event_id=ticket.event_id,
        ticket_id=ticket.id,
        customer_name="John Doe",
        customer_email="john@example.com",
        quantity=quantity,
        amount=amount,
        status=OrderStatus[order_status],
    )
    db.add(order)
    db.flush()
    payment = Payment(
        order_id=order.id,
        provider=PaymentProvider.EPOINT,
        status=PaymentStatus[payment_status],
        amount=amount,
        provider_transaction_id=transaction,
    )
    db.add_all([order, payment])
    db.commit()
    db.refresh(order)
    db.refresh(payment)
    return order, payment