from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.events import router as events_router
from app.api.health import router as health_router
from app.api.payments import router as payments_router
from app.api.tickets import router as tickets_router
from app.config import settings

app = FastAPI(title="E-Bilet Payment Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

app.include_router(health_router)
app.include_router(events_router)
app.include_router(payments_router)
app.include_router(tickets_router)


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "E-Bilet Payment Backend"}