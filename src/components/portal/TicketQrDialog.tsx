import * as Dialog from '@radix-ui/react-dialog'
import {
  CalendarBlank,
  Clock,
  DownloadSimple,
  MapPin,
  ShieldCheck,
  SpinnerGap,
  Ticket,
  UserCircle,
  X,
} from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { QrCode } from '@/components/portal/QrCode'
import { formatEventPrice, type EventRecord } from '@/data/events'
import type { MyEventRegistration } from '@/data/myEvents'
import { usePlatformSettings } from '@/hooks/usePlatformSettings'

interface TicketQrDialogProps {
  event: EventRecord | null
  registration: MyEventRegistration | null
  onClose: () => void
}

type ExportState = 'idle' | 'rendering' | 'error'

async function waitForTicketAssets(ticket: HTMLElement) {
  await document.fonts.ready

  const timeoutAt = Date.now() + 3000
  while (
    !ticket.querySelector('img[alt*="giriş QR kodu"]') &&
    Date.now() < timeoutAt
  ) {
    await new Promise((resolve) => window.setTimeout(resolve, 50))
  }

  const images = Array.from(ticket.querySelectorAll('img'))
  await Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve) => {
          if (image.complete) {
            resolve()
            return
          }
          image.addEventListener('load', () => resolve(), { once: true })
          image.addEventListener('error', () => resolve(), { once: true })
        }),
    ),
  )
}

export function TicketQrDialog({
  event,
  registration,
  onClose,
}: TicketQrDialogProps) {
  const { modules } = usePlatformSettings()
  const [exportState, setExportState] = useState<ExportState>('idle')
  const ticketRef = useRef<HTMLDivElement>(null)
  const open = Boolean(event && registration?.ticketActive)
  const isParticipant = registration?.registrationType === 'participant'

  async function downloadTicketPdf() {
    if (!event || !registration || !ticketRef.current || !modules.pdfBuilder)
      return

    setExportState('rendering')

    // html2canvas measures font baselines with a 1px image. Tailwind's
    // block image reset shifts that measurement and the exported text.
    const fontMetricsStyle = document.createElement('style')
    fontMetricsStyle.textContent =
      'img[width="1"][height="1"] { display: inline-block !important; }'

    try {
      await waitForTicketAssets(ticketRef.current)

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      document.head.appendChild(fontMetricsStyle)
      const canvas = await html2canvas(ticketRef.current, {
        backgroundColor: '#FFFFFF',
        logging: false,
        scale: Math.min(window.devicePixelRatio * 2, 3),
        useCORS: true,
        onclone: (clonedDocument) => {
          clonedDocument.documentElement.dataset.theme = 'light'
          clonedDocument
            .querySelector<HTMLElement>('[data-ticket-card]')
            ?.classList.add('ticket-export-mode')
        },
      })

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 12
      const scale = Math.min(
        (pageWidth - margin * 2) / canvas.width,
        (pageHeight - margin * 2) / canvas.height,
      )
      const imageWidth = canvas.width * scale
      const imageHeight = canvas.height * scale
      const x = (pageWidth - imageWidth) / 2
      const y = (pageHeight - imageHeight) / 2

      pdf.setFillColor(246, 251, 255)
      pdf.rect(0, 0, pageWidth, pageHeight, 'F')
      pdf.addImage(
        canvas.toDataURL('image/png'),
        'PNG',
        x,
        y,
        imageWidth,
        imageHeight,
        undefined,
        'FAST',
      )
      pdf.save(`temas-${event.id}-bilet.pdf`)
      setExportState('idle')
    } catch (error) {
      console.error('Ticket PDF export failed', error)
      setExportState('error')
    } finally {
      fontMetricsStyle.remove()
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setExportState('idle')
          onClose()
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="registration-overlay bg-deep/76 fixed inset-0 z-50 backdrop-blur-md" />
        <Dialog.Content className="registration-dialog bg-canvas border-cyan/45 fixed right-0 bottom-0 left-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-3xl border shadow-[0_32px_110px_rgba(122,58,208,0.45)] sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-[620px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl">
          {event && registration ? (
            <>
              <header className="border-line/35 flex items-start justify-between gap-5 border-b px-5 py-4 sm:px-6 sm:py-5">
                <div>
                  <Dialog.Title className="text-ink text-xl font-bold tracking-[-0.035em] sm:text-2xl">
                    Rəqəmsal giriş bileti
                  </Dialog.Title>
                  <Dialog.Description className="text-muted mt-1 text-xs leading-5">
                    QR kodu girişdə göstərin və ya bileti PDF kimi saxlayın.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="border-line/50 bg-surface text-muted hover:border-accent hover:text-ink grid size-10 shrink-0 place-items-center rounded-xl border transition-colors"
                    aria-label="Bilet pəncərəsini bağla"
                  >
                    <X size={19} weight="bold" />
                  </button>
                </Dialog.Close>
              </header>

              <div className="min-h-0 overflow-y-auto p-3 sm:p-5">
                <div
                  ref={ticketRef}
                  data-ticket-card
                  className="ticket-export-surface rounded-[28px] bg-[#FFFFFF] p-2 text-[#041780] sm:p-3"
                >
                  <article className="digital-ticket-card overflow-hidden rounded-[24px] border border-[#059FD2] bg-white shadow-[0_22px_60px_rgba(122,58,208,0.16)]">
                    <header className="ticket-brand-band bg-[#041780] px-5 py-5 text-white sm:px-7 sm:py-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-[#059FD2] uppercase">
                            <Ticket size={15} weight="fill" />
                            Digital entry pass
                          </span>
                          <h2 className="mt-3 text-2xl leading-[1.12] font-extrabold tracking-[-0.045em] text-white sm:text-3xl">
                            {event.title}
                          </h2>
                          <p className="mt-2 text-xs font-medium text-[#FFFFFF]">
                            {event.category}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-2">
                          <span className="inline-flex items-center justify-center rounded-full border border-[#52D2E3] bg-[#52D2E3] px-2.5 py-1 text-[11px] leading-none font-bold whitespace-nowrap text-[#041780]">
                            {formatEventPrice(event)}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center rounded-full border px-2.5 py-1 text-[11px] leading-none font-bold whitespace-nowrap ${
                              isParticipant
                                ? 'border-[#B366F0] bg-[rgba(179,102,240,0.22)] text-white'
                                : 'border-[#059FD2] bg-[rgba(5,159,210,0.2)] text-[#BDEFFF]'
                            }`}
                          >
                            {isParticipant ? 'İştirakçı' : 'Qonaq'}
                          </span>
                        </div>
                      </div>
                    </header>

                    <div className="ticket-details-grid grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-7">
                      <TicketDetail
                        icon={UserCircle}
                        label="Bilet sahibi"
                        value={registration.ticketHolderName}
                      />
                      <TicketDetail
                        icon={CalendarBlank}
                        label="Tarix"
                        value={event.dateLabel}
                      />
                      <TicketDetail
                        icon={Clock}
                        label="Saat"
                        value={event.timeLabel}
                      />
                      <TicketDetail
                        icon={MapPin}
                        label="Məkan"
                        value={event.venue}
                        secondary={event.location}
                      />
                    </div>

                    <div className="ticket-stub-divider relative border-t-2 border-dashed border-[#059FD2]">
                      <span className="absolute top-1/2 -left-[13px] size-6 -translate-y-1/2 rounded-full border border-[#059FD2] bg-[#FFFFFF]" />
                      <span className="absolute top-1/2 -right-[13px] size-6 -translate-y-1/2 rounded-full border border-[#059FD2] bg-[#FFFFFF]" />
                    </div>

                    <div className="px-5 py-6 text-center sm:px-7 sm:py-7">
                      <div className="ticket-qr-halo mx-auto w-fit rounded-[28px] border border-[#059FD2] bg-[rgba(179,102,240,0.15)] p-3 shadow-[0_0_0_8px_rgba(179,102,240,0.1),0_18px_45px_rgba(122,58,208,0.18)]">
                        <QrCode
                          value={`temas://check-in/${event.id}/${registration.qrToken}`}
                          label={`${event.title} giriş QR kodu`}
                          size={184}
                          className="shadow-none"
                        />
                      </div>
                      <p className="mt-5 font-mono text-sm font-extrabold tracking-[0.12em] text-[#041780]">
                        {registration.ticketCode}
                      </p>
                      <p className="mx-auto mt-2 max-w-sm text-[11px] leading-5 text-[rgba(122,58,208,0.7)]">
                        Bu bilet yalnız {registration.ticketHolderName} üçün
                        etibarlıdır. QR kodu giriş əməkdaşına təqdim edin.
                      </p>
                      <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-[rgba(122,58,208,0.05)] px-3 py-2.5 text-[10px] font-semibold text-[#041780]">
                        <ShieldCheck size={16} weight="fill" />
                        TƏMAS tərəfindən təhlükəsiz yaradılıb
                      </div>
                    </div>
                  </article>
                </div>
              </div>

              <footer className="border-line/35 bg-canvas/96 shrink-0 border-t px-4 py-3 backdrop-blur-xl sm:px-5 sm:py-4">
                <button
                  type="button"
                  onClick={() => void downloadTicketPdf()}
                  disabled={exportState === 'rendering' || !modules.pdfBuilder}
                  className="bg-brand hover:bg-deep flex min-h-13 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-[0_14px_34px_rgba(122,58,208,0.24)] transition-[background-color,transform] hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-wait disabled:opacity-65 disabled:hover:translate-y-0"
                >
                  {exportState === 'rendering' ? (
                    <SpinnerGap
                      className="animate-spin motion-reduce:animate-none"
                      size={20}
                      weight="bold"
                    />
                  ) : (
                    <DownloadSimple size={20} weight="bold" />
                  )}
                  {!modules.pdfBuilder
                    ? 'PDF modulu dayandırılıb'
                    : exportState === 'rendering'
                      ? 'PDF hazırlanır...'
                      : 'Bileti PDF Kimi İndir'}
                </button>

                <p
                  className={`mt-1.5 min-h-4 text-center text-[10px] ${exportState === 'error' ? 'text-deep' : 'text-muted'}`}
                  role="status"
                  aria-live="polite"
                >
                  {!modules.pdfBuilder
                    ? 'PDF ixracı platform administratoru tərəfindən müvəqqəti söndürülüb.'
                    : exportState === 'error'
                      ? 'PDF yaradıla bilmədi. Yenidən cəhd edin.'
                      : 'PDF cihazınıza birbaşa endiriləcək.'}
                </p>
              </footer>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type TicketDetailIcon = typeof CalendarBlank

function TicketDetail({
  icon: Icon,
  label,
  value,
  secondary,
}: {
  icon: TicketDetailIcon
  label: string
  value: string
  secondary?: string
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 text-left">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[rgba(179,102,240,0.2)] text-[#041780]">
        <Icon size={18} weight="fill" />
      </span>
      <span className="min-w-0">
        <span className="block text-[9px] font-bold tracking-[0.1em] text-[rgba(122,58,208,0.6)] uppercase">
          {label}
        </span>
        <span className="mt-0.5 block text-xs leading-5 font-bold text-[#041780]">
          {value}
        </span>
        {secondary ? (
          <span className="block text-[10px] leading-4 text-[rgba(122,58,208,0.65)]">
            {secondary}
          </span>
        ) : null}
      </span>
    </div>
  )
}
