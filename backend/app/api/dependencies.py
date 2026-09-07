"""Service-to-service authentication for internal payment endpoints.

Express calls FastAPI directly (server-to-server), so these endpoints are
protected with a shared bearer API key instead of user JWT auth. The Epoint
provider callback uses Epoint's own signature verification and is intentionally
NOT protected here.
"""

import hmac
from typing import Annotated

from fastapi import Header, HTTPException, status

from app.config import settings


def require_service_api_key(
    authorization: Annotated[str | None, Header()] = None,
) -> None:
    expected = settings.PAYMENT_SERVICE_API_KEY
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service authentication is not configured",
        )

    if authorization is None or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing service API key",
        )

    supplied = authorization[len("Bearer ") :].strip()
    if not supplied:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing service API key",
        )

    if not hmac.compare_digest(supplied.encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid service API key",
        )