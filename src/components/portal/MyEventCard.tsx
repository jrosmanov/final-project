import {
  CalendarBlank,
  Clock,
  IdentificationBadge,
  MapPin,
  QrCode as QrCodeIcon,
  Ticket,
  UserCircle,
} from '@phosphor-icons/react'
import type { EventRecord } from '@/data/events'
import type { MyEventRegistration } from '@/data/myEvents'

interface MyEventCardProps {
  event: EventRecord
  registration: MyEventRegistration
  onShowTicket: () => void
}

export function MyEventCard({
  event,
  registration,
  onShowTicket,
}: MyEventCardProps) {
  const isGuest = registration.registrationType === 'guest'
  const paymentPending = registration.paymentStatus === 'pending'
  const declined = registration.status === 'participant-declined'
  const refundState =
    registration.paymentStatus === 'paid'
      ? '· ödənişin qaytarılması gözlənilir'
      : registration.paymentStatus === 'refunded'
        ? '· ödəniş geri qaytarılıb'
        : ''
  const applicationLabel = registration.ticketActive
    ? isGuest
      ? 'Qonaq Bileti'
      : 'İştirakçı Bileti'
    : paymentPending
      ? 'Ödəniş gözləyir'
    : declined
      ? `Müraciət rədd edilib ${refundState}`.trim()
      : 'Müraciət gözləyir'

  return (
    <article className="my-event-card border-line/35 bg-surface/78 group overflow-hidden rounded-3xl border shadow-[0_20px_56px_rgba(122,58,208,0.08)] backdrop-blur-xl">
      <div className="purple-media relative aspect-[16/8.4] min-h-52 overflow-hidden">
        <img
          src={event.banner}
          alt={event.bannerAlt}
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
        />
        <div className="from-deep/78 via-deep/10 absolute inset-0 bg-gradient-to-t to-transparent" />
        <div className="absolute right-4 bottom-4 left-4 flex justify-end">
          <span className="bg-deep/58 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/35 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-lg">
            {isGuest ? (
              <Ticket size={14} weight="fill" />
            ) : (
              <IdentificationBadge size={14} weight="fill" />
            )}
            {applicationLabel}
          </span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-ink text-xl font-semibold tracking-[-0.035em] sm:text-2xl">
              {event.title}
            </h2>
            <p className="text-brand portal-accent-text mt-1 text-xs font-semibold">
              {event.category}
            </p>
          </div>
          <span className="border-line/40 bg-canvas/70 text-ink inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold">
            {event.pricing === 'free'
              ? 'Ödənişsiz'
              : `Ödənilib (₼${event.price})`}
          </span>
        </div>

        <div className="mt-5 grid gap-2.5 text-xs sm:grid-cols-2">
          <span className="text-muted flex items-center gap-2">
            <CalendarBlank className="text-accent" size={17} weight="fill" />
            {event.dateLabel}
          </span>
          <span className="text-muted flex items-center gap-2">
            <Clock className="text-accent" size={17} weight="fill" />
            {event.timeLabel}
          </span>
          <span className="text-muted flex items-center gap-2">
            <MapPin className="text-accent" size={17} weight="fill" />
            {event.venue}
          </span>
          <span className="text-muted flex items-center gap-2">
            <UserCircle className="text-accent" size={17} weight="fill" />
            {event.organizer}
          </span>
        </div>

        <div className="border-line/30 mt-5 border-t pt-5">
          {registration.ticketActive ? (
            <button
              type="button"
              onClick={onShowTicket}
              className="from-deep to-accent flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-3 text-xs font-semibold text-white shadow-[0_12px_28px_rgba(122,58,208,0.2)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <QrCodeIcon size={17} weight="bold" />
              Bileti / QR Kodumu Göstər
            </button>
          ) : (
            <div className="border-line/40 bg-canvas/70 text-muted rounded-xl border px-4 py-3 text-center text-xs font-semibold">
              {paymentPending
                ? 'Ödəniş tamamlandıqdan sonra bilet aktiv olacaq.'
                : declined
                  ? `Bu müraciət üçün aktiv bilet yoxdur. ${refundState}`.trim()
                  : 'Bilet təşkilatçı təsdiqindən sonra aktiv olacaq.'}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
