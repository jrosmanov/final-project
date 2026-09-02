import type {
  CompanyEventRecord,
  TicketHolder,
  TicketTier,
} from '@/context/CompanyPortalContext'

const ticketWidth = 1600
const ticketHeight = 800

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const safeRadius = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + safeRadius, y)
  context.arcTo(x + width, y, x + width, y + height, safeRadius)
  context.arcTo(x + width, y + height, x, y + height, safeRadius)
  context.arcTo(x, y + height, x, y, safeRadius)
  context.arcTo(x, y, x + width, y, safeRadius)
  context.closePath()
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
) {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (context.measureText(candidate).width <= maxWidth) {
      line = candidate
    } else {
      if (line) lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)

  lines.slice(0, maxLines).forEach((currentLine, index) => {
    context.fillText(currentLine, x, y + index * lineHeight)
  })
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () =>
      reject(new Error('QR şəklini hazırlamaq mümkün olmadı.'))
    image.src = source
  })
}

export async function generateTicketPdf(
  holder: TicketHolder,
  tier: TicketTier,
  event: CompanyEventRecord,
) {
  const [{ jsPDF }, QRCode] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
  ])

  await document.fonts?.ready
  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      ticketId: holder.ticketId,
      holderId: holder.id,
      eventId: event.id,
    }),
    {
      width: 520,
      margin: 1,
      color: { dark: '#041780', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    },
  )
  const qrImage = await loadImage(qrDataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = ticketWidth
  canvas.height = ticketHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('PDF bileti hazırlamaq mümkün olmadı.')

  const background = context.createLinearGradient(
    0,
    0,
    ticketWidth,
    ticketHeight,
  )
  background.addColorStop(0, '#041780')
  background.addColorStop(0.58, '#0038a1')
  background.addColorStop(1, '#059fd2')
  context.fillStyle = background
  roundedRect(context, 0, 0, ticketWidth, ticketHeight, 54)
  context.fill()

  context.globalAlpha = 0.14
  context.fillStyle = '#52d2e3'
  context.beginPath()
  context.arc(230, 90, 260, 0, Math.PI * 2)
  context.fill()
  context.beginPath()
  context.arc(1210, 760, 420, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 1

  context.fillStyle = '#52d2e3'
  context.font = '700 26px Poppins, sans-serif'
  context.letterSpacing = '5px'
  context.fillText('E-BİLET • DIGITAL PASS', 92, 98)
  context.letterSpacing = '0px'

  context.fillStyle = '#ffffff'
  context.font = '700 48px Poppins, sans-serif'
  drawWrappedText(context, event.title, 92, 178, 900, 58, 2)

  context.fillStyle = 'rgba(255,255,255,0.68)'
  context.font = '500 22px Poppins, sans-serif'
  const eventDate = new Intl.DateTimeFormat('az-AZ', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${event.date}T00:00:00`))
  context.fillText(`${eventDate}  •  ${event.venue}`, 92, 286)

  context.fillStyle = 'rgba(82,210,227,0.82)'
  context.font = '600 19px Poppins, sans-serif'
  context.fillText('İŞTİRAKÇI', 92, 354)
  context.fillStyle = '#ffffff'
  context.font = '700 42px Poppins, sans-serif'
  drawWrappedText(context, holder.name, 92, 405, 820, 50, 1)
  context.fillStyle = 'rgba(255,255,255,0.64)'
  context.font = '500 21px Poppins, sans-serif'
  context.fillText(holder.email, 92, 444)

  context.fillStyle = '#ffffff'
  context.font = '600 19px Poppins, sans-serif'
  context.fillText('BİLET NÖVÜ', 92, 512)
  context.fillText('SERİYA KODU', 440, 512)
  context.fillStyle = '#52d2e3'
  context.font = '700 30px Poppins, sans-serif'
  context.fillText(tier.name, 92, 552)
  context.fillText(holder.ticketId, 440, 552)

  context.fillStyle = 'rgba(255,255,255,0.84)'
  context.font = '600 18px Poppins, sans-serif'
  context.fillText('İMTİYAZLAR', 92, 620)
  context.font = '500 18px Poppins, sans-serif'
  tier.privileges.slice(0, 3).forEach((privilege, index) => {
    const y = 658 + index * 34
    context.fillStyle = '#52d2e3'
    context.beginPath()
    context.arc(101, y - 7, 5, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = 'rgba(255,255,255,0.78)'
    context.fillText(privilege, 122, y)
  })

  context.fillStyle = '#ffffff'
  roundedRect(context, 1110, 86, 390, 560, 38)
  context.fill()
  context.drawImage(qrImage, 1160, 136, 290, 290)
  context.fillStyle = '#041780'
  context.textAlign = 'center'
  context.font = '700 22px Poppins, sans-serif'
  context.fillText('GİRİŞ ÜÇÜN QR KOD', 1305, 472)
  context.fillStyle = '#6672a5'
  context.font = '500 18px Poppins, sans-serif'
  context.fillText('Kodu girişdə təqdim edin', 1305, 508)
  context.fillStyle = '#059fd2'
  context.font = '700 20px Poppins, sans-serif'
  context.fillText(holder.issuedAt, 1305, 556)
  context.fillStyle = '#6672a5'
  context.font = '600 16px Poppins, sans-serif'
  drawWrappedText(context, event.title, 1305, 600, 310, 22, 2)
  context.textAlign = 'left'

  context.fillStyle = 'rgba(255,255,255,0.55)'
  context.font = '500 17px Poppins, sans-serif'
  context.fillText(
    'Bu rəqəmsal bilet bir nəfər üçün etibarlıdır və yoxlama zamanı təsdiqlənir.',
    92,
    764,
  )

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [105, 210],
    compress: true,
  })
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 105)
  pdf.setProperties({
    title: `${event.title} — ${holder.name}`,
    subject: `${tier.name} • ${holder.ticketId}`,
    author: 'e-bilet',
  })
  pdf.save(`ticket-${holder.ticketId}.pdf`)
}
