"""Local ticket PDF storage.

Kept behind a small interface so it can later be replaced by object storage
(S3/R2) without touching issuance/API code. Filenames are always derived from
the ticket UUID, never from client input.
"""

from __future__ import annotations

from pathlib import Path
from uuid import UUID


class TicketStorage:
    def __init__(self, base_dir: Path | str) -> None:
        self.base_dir = Path(base_dir)

    def _path_for(self, ticket_id: UUID | str) -> Path:
        return self.base_dir / f"{ticket_id}.pdf"

    def save(self, ticket_id: UUID | str, content: bytes) -> str:
        self.base_dir.mkdir(parents=True, exist_ok=True)
        path = self._path_for(ticket_id)
        path.write_bytes(content)
        return path.name

    def read(self, ticket_id: UUID | str) -> bytes | None:
        path = self._path_for(ticket_id)
        return path.read_bytes() if path.exists() else None

    def resolve(self, ticket_id: UUID | str) -> Path:
        return self._path_for(ticket_id)

    def exists(self, ticket_id: UUID | str) -> bool:
        return self._path_for(ticket_id).exists()

    def remove(self, ticket_id: UUID | str) -> None:
        path = self._path_for(ticket_id)
        if path.exists():
            path.unlink()


def get_ticket_storage() -> TicketStorage:
    from app.config import settings

    return TicketStorage(settings.TICKET_STORAGE_DIR)