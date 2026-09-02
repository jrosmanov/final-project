import { CheckCircle, QrCode, Scan, WarningCircle } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'

export type ScanResultStatus = 'success' | 'already' | 'invalid'

interface SimulatedQrScannerProps {
  ticketOptions: Array<{ ticketId: string; name: string }>
  onScan: (ticketId: string) => ScanResultStatus | Promise<ScanResultStatus>
}

export function SimulatedQrScanner({
  ticketOptions,
  onScan,
}: SimulatedQrScannerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const [active, setActive] = useState(false)
  const [ticketId, setTicketId] = useState(ticketOptions[0]?.ticketId ?? '')
  const [result, setResult] = useState<{
    status: ScanResultStatus
    ticketId: string
  } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const width = canvas.width
    const height = canvas.height
    let scanY = 34
    let direction = 1

    function drawFrame() {
      if (!context) return
      context.clearRect(0, 0, width, height)
      const gradient = context.createLinearGradient(0, 0, width, height)
      gradient.addColorStop(0, '#020d48')
      gradient.addColorStop(1, '#041780')
      context.fillStyle = gradient
      context.fillRect(0, 0, width, height)

      context.strokeStyle = 'rgba(82, 210, 227, 0.1)'
      context.lineWidth = 1
      for (let x = 0; x <= width; x += 28) {
        context.beginPath()
        context.moveTo(x, 0)
        context.lineTo(x, height)
        context.stroke()
      }
      for (let y = 0; y <= height; y += 28) {
        context.beginPath()
        context.moveTo(0, y)
        context.lineTo(width, y)
        context.stroke()
      }

      const frameSize = Math.min(width, height) * 0.62
      const left = (width - frameSize) / 2
      const top = (height - frameSize) / 2
      context.strokeStyle = active ? '#52d2e3' : 'rgba(82, 210, 227, 0.45)'
      context.lineWidth = 4
      const corner = 34
      const segments = [
        [left, top + corner, left, top, left + corner, top],
        [
          left + frameSize - corner,
          top,
          left + frameSize,
          top,
          left + frameSize,
          top + corner,
        ],
        [
          left,
          top + frameSize - corner,
          left,
          top + frameSize,
          left + corner,
          top + frameSize,
        ],
        [
          left + frameSize - corner,
          top + frameSize,
          left + frameSize,
          top + frameSize,
          left + frameSize,
          top + frameSize - corner,
        ],
      ]
      for (const [x1, y1, x2, y2, x3, y3] of segments) {
        context.beginPath()
        context.moveTo(x1, y1)
        context.lineTo(x2, y2)
        context.lineTo(x3, y3)
        context.stroke()
      }

      if (active) {
        context.strokeStyle = '#059fd2'
        context.shadowColor = '#52d2e3'
        context.shadowBlur = 14
        context.lineWidth = 2
        context.beginPath()
        context.moveTo(left + 8, top + scanY)
        context.lineTo(left + frameSize - 8, top + scanY)
        context.stroke()
        context.shadowBlur = 0
        scanY += direction * 1.5
        if (scanY >= frameSize - 34 || scanY <= 34) direction *= -1
        animationFrameRef.current = window.requestAnimationFrame(drawFrame)
      }
    }

    drawFrame()
    return () => {
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [active])

  async function handleScan() {
    if (!ticketId.trim()) return
    const status = await onScan(ticketId)
    setResult({ status, ticketId })
    setActive(false)
  }

  const resultConfig = result
    ? {
        success: {
          title: 'Check-in uğurla tamamlandı',
          detail: `${result.ticketId} bileti təsdiqləndi.`,
          className: 'border-cyan/45 bg-cyan/12 text-brand dark:text-cyan',
          icon: CheckCircle,
        },
        already: {
          title: 'İştirakçı artıq daxil olub',
          detail: `${result.ticketId} bileti əvvəl yoxlanılıb.`,
          className:
            'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
          icon: WarningCircle,
        },
        invalid: {
          title: 'Bilet təsdiqlənmədi',
          detail: 'Kod təsdiqlənmiş iştirakçı siyahısında yoxdur.',
          className:
            'border-red-500/30 bg-red-500/8 text-red-600 dark:text-red-300',
          icon: WarningCircle,
        },
      }[result.status]
    : null

  return (
    <article className="border-line/30 bg-surface overflow-hidden rounded-3xl border shadow-[0_18px_55px_rgba(4,23,128,0.08)]">
      <div className="border-line/25 flex items-center justify-between gap-3 border-b p-5">
        <div>
          <p className="text-accent text-[9px] font-bold tracking-[0.13em] uppercase">
            QR check-in
          </p>
          <h2 className="text-ink mt-1 text-base font-bold">Canlı skaner</h2>
        </div>
        <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
          <QrCode size={21} weight="duotone" />
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div className="border-cyan/25 relative overflow-hidden rounded-2xl border bg-[#020d48]">
          <canvas
            ref={canvasRef}
            width={520}
            height={350}
            className="block aspect-[1.48/1] w-full"
            aria-label="Simulyasiya edilmiş QR kamera görünüşü"
          />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/30 px-2.5 py-1 text-[8px] font-bold text-white backdrop-blur">
            <span
              className={`size-1.5 rounded-full ${active ? 'bg-cyan animate-pulse' : 'bg-white/35'}`}
            />
            {active ? 'Kamera aktivdir' : 'Kamera gözləyir'}
          </span>
          {!active ? (
            <button
              type="button"
              onClick={() => {
                setResult(null)
                setActive(true)
              }}
              className="text-deep absolute inset-0 m-auto flex h-12 w-fit items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold shadow-xl"
            >
              <Scan size={18} weight="bold" /> Skaneri başlat
            </button>
          ) : null}
        </div>

        <label className="mt-4 block">
          <span className="company-field-label">
            Simulyasiya üçün bilet kodu
          </span>
          <select
            value={ticketId}
            onChange={(event) => setTicketId(event.target.value)}
            className="portal-input cursor-pointer"
          >
            {ticketOptions.map((ticket) => (
              <option key={ticket.ticketId} value={ticket.ticketId}>
                {ticket.ticketId} — {ticket.name}
              </option>
            ))}
            <option value="INVALID-QR-0000">
              INVALID-QR-0000 — Yanlış kod
            </option>
          </select>
        </label>

        <button
          type="button"
          onClick={handleScan}
          disabled={!active}
          className="bg-deep hover:bg-brand mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-colors disabled:opacity-40"
        >
          <Scan size={17} weight="bold" /> QR kodu oxut
        </button>

        {resultConfig ? (
          <div
            className={`mt-4 flex items-start gap-3 rounded-2xl border p-3.5 ${resultConfig.className}`}
            role="status"
          >
            <resultConfig.icon
              className="mt-0.5 shrink-0"
              size={19}
              weight="fill"
            />
            <div>
              <p className="text-[11px] font-bold">{resultConfig.title}</p>
              <p className="mt-1 text-[9px] leading-4 opacity-75">
                {resultConfig.detail}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </article>
  )
}
