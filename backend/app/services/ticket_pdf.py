"""Ticket PDF rendering.

Uses reportlab to render a printable ticket containing event/ticket/attendee
information and the signed QR. No payment credentials or secrets are included.
"""

from __future__ import annotations

import io
import textwrap
from uuid import UUID

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib.pagesizes import A5
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as pdf_canvas

TICKET_TITLE = "E-Bilet"


def render_ticket_pdf(
    *,
    event_name: str,
    ticket_type_name: str,
    attendee_name: str,
    ticket_id: UUID,
    qr_value: str,
) -> bytes:
    """Render a one-page A5 ticket PDF and return its bytes."""
    buffer = io.BytesIO()
    page = pdf_canvas.Canvas(buffer, pagesize=A5)
    width, height = A5
    margin = 12 * mm
    centre_x = width / 2.0

    page.setTitle(f"{event_name} - {ticket_type_name}")
    page.setAuthor(TICKET_TITLE)

    _centred(page, centre_x, height - 24 * mm, TICKET_TITLE, 16, bold=True)
    _centred(page, centre_x, height - 38 * mm, event_name, 13, bold=True)

    _centred(
        page,
        centre_x,
        height - 52 * mm,
        ticket_type_name,
        11,
    )
    _centred(
        page,
        centre_x,
        height - 62 * mm,
        attendee_name,
        12,
        bold=True,
    )

    _line(page, margin, height - 72 * mm, width - margin)

    board_top = height - 72 * mm
    board_height = 78 * mm
    qr_size = 52 * mm
    _board(page, margin, margin + 8 * mm, width - margin, board_top - margin)

    qrw = QrCodeWidget(
        qr_value,
        barHeight=qr_size,
        barWidth=qr_size,
        barBorder=4,
    )
    drawing = Drawing(qr_size, qr_size)
    drawing.add(qrw)
    renderQR = renderPDF.draw
    renderQR(drawing, page, centre_x - qr_size / 2.0, board_top - board_height)

    ticket_id_label = f"Ticket ID: {ticket_id}"
    wrapped = textwrap.wrap(ticket_id_label, width=int((width - 2 * margin) / 1.5))
    y = board_height - 26 * mm
    for part in wrapped:
        _centred(page, centre_x, margin + y, part, 9)
        y -= 4 * mm
    printed = f"Printed: {_today()}"
    _centred(page, centre_x, margin + 4 * mm, printed, 8)

    page.showPage()
    page.save()
    return buffer.getvalue()


def _centred(page: pdf_canvas.Canvas, x: float, y: float, text: str,
             size: float, bold: bool = False) -> None:
    font = "Helvetica-Bold" if bold else "Helvetica"
    page.setFont(font, size)
    page.drawCentredString(x, y, text)


def _line(page: pdf_canvas.Canvas, x1: float, y: float, x2: float) -> None:
    page.setLineWidth(0.7)
    page.line(x1, y, x2, y)


def _board(page: pdf_canvas.Canvas, x1: float, y1: float, x2: float, y2: float) -> None:
    page.setLineWidth(1)
    page.rect(x1, y1, x2 - x1, y2 - y1)


def _today() -> str:
    from datetime import date

    return date.today().isoformat()