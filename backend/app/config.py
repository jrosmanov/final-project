from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    DATABASE_URL: str = (
        "postgresql+psycopg://postgres:postgres@localhost:5432/e_bilet"
    )

    # Service-to-service authentication: the Express backend must send
    # `Authorization: Bearer <PAYMENT_SERVICE_API_KEY>` to internal payment
    # endpoints. Never commit a real value.
    PAYMENT_SERVICE_API_KEY: str = ""

    # Outbound webhooks to the Express backend (payment/order transitions).
    # Configured now so the webhook step later only needs the sender logic.
    PAYMENT_WEBHOOK_URL: str = ""
    PAYMENT_WEBHOOK_SECRET: str = ""

    EPOINT_PUBLIC_KEY: str = ""
    EPOINT_PRIVATE_KEY: str = ""
    EPOINT_API_URL: str = "https://epoint.az/api/1/request"
    EPOINT_STATUS_URL: str = "https://epoint.az/api/1/get-status"
    EPOINT_CURRENCY: str = "AZN"
    EPOINT_LANGUAGE: str = "az"
    EPOINT_SUCCESS_REDIRECT_URL: str = ""
    EPOINT_ERROR_REDIRECT_URL: str = ""

    # PENDING payments older than this are candidates for status reconciliation.
    RECONCILIATION_PENDING_MINUTES: int = 5

    # Ticket issuance.
    QR_SECRET: str = ""
    TICKET_STORAGE_DIR: str = "storage/tickets"
    TICKET_EXPIRY_DAYS: int = 365

    # Allowed browser origins for the web app (comma-separated).
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:4173"

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()