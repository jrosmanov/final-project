import type { Prisma } from '@prisma/client'
import PDFDocument from 'pdfkit'
import QRCode from 'qrcode'

export type TicketEmailRegistration = Prisma.RegistrationGetPayload<{
  include: { event: true; user: true; ticketTier: true }
}>

function statusLabel(status: TicketEmailRegistration['status']) {
  const labels = {
    pending: 'Gözləyir',
    approved: 'Təsdiqlənib',
    declined: 'Rədd edilib',
    completed: 'Tamamlanıb',
  } as const
  return labels[status]
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('az-AZ', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Baku',
  }).format(value)
}

/** Builds the final approved ticket entirely in memory for email attachment. */
export async function generateTicketPdf(
  registration: TicketEmailRegistration,
): Promise<Buffer> {
  const qrValue = `temas://check-in/${registration.event.id}/${registration.qrToken}`
  const qrImage = await QRCode.toBuffer(qrValue, {
    type: 'png',
    width: 560,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: '#041780', light: '#FFFFFF' },
  })

  return new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `${registration.event.title} — ${registration.ticketCode}`,
        Subject: 'Təsdiqlənmiş rəqəmsal giriş bileti',
        Author: 'TƏMAS',
      },
    })
    const chunks: Buffer[] = []

    document.on('data', (chunk: Buffer) => chunks.push(chunk))
    document.on('end', () => resolve(Buffer.concat(chunks)))
    document.on('error', reject)

    try {
      const regularFont =
        require.resolve('@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff')
      const boldFont =
        require.resolve('@fontsource/noto-sans/files/noto-sans-latin-ext-700-normal.woff')
      document.registerFont('NotoSans', regularFont)
      document.registerFont('NotoSansBold', boldFont)

      document.rect(0, 0, document.page.width, 146).fill('#041780')
      document
        .font('NotoSansBold')
        .fillColor('#52D2E3')
        .fontSize(12)
        .text('TƏMAS  •  DIGITAL ENTRY PASS', 48, 44)
      document
        .fillColor('#FFFFFF')
        .fontSize(25)
        .text(registration.event.title, 48, 72, { width: 499 })

      document
        .roundedRect(48, 174, 499, 410, 14)
        .fillAndStroke('#F7FBFF', '#C9EAF4')

      document
        .font('NotoSansBold')
        .fillColor('#041780')
        .fontSize(15)
        .text('Təsdiqlənmiş bilet', 72, 202)

      const details: Array<[string, string]> = [
        ['Bilet sahibi', registration.user.name],
        ['Tədbir', registration.event.title],
        ['Bilet növü', registration.ticketTier?.name ?? 'Standart'],
        ['Seriya kodu', registration.ticketCode],
        ['Verilmə tarixi', formatDate(registration.createdAt)],
        ['Status', statusLabel(registration.status)],
        [
          'Tədbir vaxtı',
          [registration.event.date, registration.event.startTime]
            .filter(Boolean)
            .join(' • '),
        ],
        [
          'Məkan',
          [registration.event.venue, registration.event.location]
            .filter(Boolean)
            .join(', '),
        ],
      ]

      let y = 244
      for (const [label, value] of details) {
        document
          .font('NotoSans')
          .fillColor('#6672A5')
          .fontSize(9)
          .text(label.toUpperCase(), 72, y, { width: 235 })
        document
          .font('NotoSansBold')
          .fillColor('#041780')
          .fontSize(11)
          .text(value || '—', 72, y + 14, { width: 235 })
        y += 52
      }

      document.roundedRect(334, 226, 180, 220, 12).fill('#FFFFFF')
      document.image(qrImage, 354, 246, { width: 140, height: 140 })
      document
        .font('NotoSansBold')
        .fillColor('#041780')
        .fontSize(9)
        .text('GİRİŞ ÜÇÜN QR KOD', 354, 397, {
          width: 140,
          align: 'center',
        })
      document
        .font('NotoSans')
        .fillColor('#6672A5')
        .fontSize(7.5)
        .text('Kodu girişdə təqdim edin', 354, 417, {
          width: 140,
          align: 'center',
        })

      document
        .font('NotoSans')
        .fillColor('#6672A5')
        .fontSize(9)
        .text(
          'Bu bilet yalnız göstərilən bilet sahibi üçün etibarlıdır. QR kodu giriş əməkdaşına təqdim edin.',
          72,
          610,
          { width: 451, align: 'center' },
        )

      document.end()
    } catch (error) {
      document.removeAllListeners()
      reject(error)
    }
  })
}
