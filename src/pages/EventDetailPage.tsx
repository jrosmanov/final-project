import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  Info,
  MapPin,
  MicrophoneStage,
  NavigationArrow,
  ShieldCheck,
  Storefront,
  Ticket,
  UserCircle,
  UsersThree,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { RegistrationDialog } from '@/components/events/RegistrationDialog'
import { StandDirectory } from '@/components/stands/StandDirectory'
import { formatEventPrice, type EventRecord } from '@/data/events'
import { useApiResource } from '@/hooks/useApiResource'
import { useBasePath } from '@/hooks/useBasePath'
import { useAuth } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { meApi, publicApi } from '@/services/api'

const statusLabels = {
  active: 'Davam edir',
  upcoming: 'Qarşıdan gəlir',
  past: 'Başa çatıb',
} as const

interface EventDetailPageProps {
  eventId?: string
}

export function EventDetailPage({ eventId }: EventDetailPageProps = {}) {
  const { id } = useParams<{ id: string }>()
  const resolvedId = eventId ?? id
  const base = useBasePath()
  const {
    data: event,
    loading,
    reload,
  } = useApiResource<EventRecord>(
    (signal) => publicApi.event(resolvedId!, signal),
    [resolvedId],
    { enabled: Boolean(resolvedId) },
  )

  if (loading) {
    return (
      <div className="grid min-h-[50dvh] place-items-center">
        <p className="text-muted animate-pulse text-sm">Tədbir yüklənir...</p>
      </div>
    )
  }

  if (!event) return <Navigate to={`${base}/events`} replace />

  return <EventDetail event={event} onRegistrationComplete={reload} />
}

function EventDetail({
  event,
  onRegistrationComplete,
}: {
  event: EventRecord
  onRegistrationComplete: () => void
}) {
  useDocumentTitle(`${event.title} | TƏMAS`)
  const { account } = useAuth()
  const base = useBasePath()
  const [registrationOpen, setRegistrationOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<EventDetailTab>('about')
  const isPast = event.status === 'past'
  const priceLabel = formatEventPrice(event)
  const userId = account?.type === 'user' ? account.id : ''
  const {
    data: approvedEvents,
    loading: standAccessLoading,
    reload: reloadApprovedEvents,
  } = useApiResource<EventRecord[]>(
    (signal) => meApi.approvedEvents(signal),
    [userId],
    { enabled: Boolean(userId) },
  )
  const canAccessStands = Boolean(
    approvedEvents?.some((approvedEvent) =>
      event.eventId
        ? approvedEvent.eventId === event.eventId
        : approvedEvent.id === event.id,
    ),
  )

  return (
    <div className="event-detail-page pb-24 xl:pb-0">
      <section className="border-line/30 border-b">
        <div className="pt-1 pb-8 sm:pb-10">
          <Link
            to={`${base}/events`}
            className="text-muted hover:text-ink inline-flex items-center gap-2 text-xs font-semibold transition-colors"
          >
            <ArrowLeft size={17} weight="bold" />
            Tədbirlər kataloquna qayıt
          </Link>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
            <div className="min-w-0">
              <div className="purple-media relative aspect-[16/8.4] min-h-[270px] overflow-hidden rounded-3xl shadow-[0_28px_80px_rgba(122,58,208,0.2)] sm:min-h-[360px]">
                <img
                  src={event.banner}
                  alt={event.bannerAlt}
                  className="size-full object-cover"
                />
                <div className="from-deep/88 via-deep/22 absolute inset-0 bg-gradient-to-t to-transparent" />
                <div className="absolute right-0 bottom-0 left-0 p-5 text-white sm:p-8 lg:p-10">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="border-cyan/45 bg-deep/55 inline-flex items-center rounded-full border px-3 py-1 text-[11px] leading-none font-semibold whitespace-nowrap backdrop-blur-xl">
                      {statusLabels[event.status]}
                    </span>
                    <span className="text-deep inline-flex items-center rounded-full border border-transparent bg-white px-3 py-1 text-[11px] leading-none font-bold whitespace-nowrap">
                      {event.pricing === 'free'
                        ? 'Ödənişsiz'
                        : `₼${event.price}`}
                    </span>
                  </div>
                  <p className="text-cyan text-xs font-semibold">
                    {event.category}
                  </p>
                  <h1 className="mt-1 max-w-[900px] text-[clamp(2rem,5.2vw,4.8rem)] leading-[1.02] font-semibold tracking-[-0.055em]">
                    {event.title}
                  </h1>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetadataItem
                  icon={CalendarBlank}
                  label="Tarix"
                  value={event.dateLabel}
                />
                <MetadataItem
                  icon={Clock}
                  label="Saat"
                  value={event.timeLabel}
                />
                <MetadataItem icon={MapPin} label="Məkan" value={event.venue} />
                <MetadataItem
                  icon={UserCircle}
                  label="Təşkilatçı"
                  value={event.organizer}
                />
              </div>
            </div>

            <aside className="border-line/40 bg-surface/82 sticky top-24 hidden rounded-3xl border p-6 shadow-[0_24px_70px_rgba(122,58,208,0.12)] backdrop-blur-2xl xl:block">
              <p className="text-muted text-xs font-medium">Bilet qiyməti</p>
              <p className="text-ink mt-1 text-3xl font-semibold tracking-[-0.04em]">
                {priceLabel}
              </p>
              <p className="text-muted mt-3 text-xs leading-5">
                Giriş QR kodu, tədbir proqramı və şəxsi kabinet biletdə
                daxildir.
              </p>
              <button
                type="button"
                onClick={() => setRegistrationOpen(true)}
                disabled={isPast}
                className="from-deep to-accent group mt-6 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_16px_38px_rgba(122,58,208,0.26)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
              >
                <Ticket size={19} weight="fill" />
                {isPast ? 'Qeydiyyat bağlanıb' : 'Qeydiyyatdan Keç'}
                {!isPast ? (
                  <ArrowRight
                    size={18}
                    weight="bold"
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                ) : null}
              </button>
              <div className="border-line/30 mt-5 space-y-2 border-t pt-5">
                <span className="text-muted flex items-center gap-2 text-[11px]">
                  <CheckCircle
                    className="text-accent"
                    size={16}
                    weight="fill"
                  />
                  Mobil QR giriş bileti
                </span>
                <span className="text-muted flex items-center gap-2 text-[11px]">
                  <ShieldCheck
                    className="text-accent"
                    size={16}
                    weight="fill"
                  />
                  Təhlükəsiz demo qeydiyyat
                </span>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <div className="grid gap-8 py-10 sm:py-12 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
        <main className="min-w-0">
          <div
            className="portal-nav-scroll border-line/35 bg-surface/76 flex items-center gap-1 overflow-x-auto rounded-2xl border p-1.5 shadow-[0_14px_42px_rgba(122,58,208,0.06)]"
            role="tablist"
            aria-label="Tədbir məlumatları"
          >
            {eventDetailTabs.map((tab) => {
              const Icon = tab.icon
              const selected = activeTab === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`event-tab-${tab.value}`}
                  onClick={() => setActiveTab(tab.value)}
                  className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-[background-color,color,transform] active:translate-y-px ${
                    selected
                      ? 'bg-brand text-white shadow-[0_10px_24px_rgba(122,58,208,0.2)]'
                      : 'text-muted hover:bg-accent/8 hover:text-ink'
                  }`}
                >
                  <Icon size={17} weight={selected ? 'fill' : 'regular'} />
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div id={`event-tab-${activeTab}`} role="tabpanel" className="mt-7">
            {activeTab === 'about' ? (
              <section>
                <p className="text-brand portal-accent-text text-xs font-semibold">
                  Tədbir haqqında
                </p>
                <h2 className="text-ink mt-1 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                  Proqramın detalları
                </h2>
                <div className="text-muted mt-4 space-y-4 text-sm leading-7 sm:text-base">
                  {event.description.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ) : null}

            {activeTab === 'agenda' ? (
              <section>
                <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
                  <MicrophoneStage size={17} weight="fill" />
                  Gündəlik
                </p>
                <h2 className="text-ink mt-1 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                  Agenda və cədvəl
                </h2>
                <div className="event-agenda mt-6 space-y-3">
                  {event.agenda.map((item) => (
                    <article
                      key={`${item.time}-${item.title}`}
                      className="border-line/35 bg-surface/70 relative grid gap-3 rounded-2xl border p-4 pl-5 shadow-[0_12px_38px_rgba(122,58,208,0.055)] sm:grid-cols-[72px_1fr] sm:gap-5 sm:p-5"
                    >
                      <time className="text-brand portal-accent-text font-mono text-sm font-bold">
                        {item.time}
                      </time>
                      <div>
                        <h3 className="text-ink text-sm font-semibold sm:text-base">
                          {item.title}
                        </h3>
                        <p className="text-muted mt-1 text-xs leading-5 sm:text-sm">
                          {item.description}
                        </p>
                        {item.speaker ? (
                          <p className="text-brand portal-accent-text mt-2 text-[11px] font-semibold">
                            {item.speaker}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {activeTab === 'speakers' ? (
              <section>
                <p className="text-brand portal-accent-text text-xs font-semibold">
                  Səhnədə
                </p>
                <h2 className="text-ink mt-1 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                  Spikerlər
                </h2>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {event.speakers.map((speaker) => (
                    <article
                      key={speaker.name}
                      className="border-line/35 bg-surface/72 flex items-center gap-4 rounded-2xl border p-4"
                    >
                      <span className="from-brand to-accent grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-sm font-bold text-white">
                        {speaker.initials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-ink text-sm font-semibold">
                          {speaker.name}
                        </h3>
                        <p className="text-muted mt-1 text-xs leading-5">
                          {speaker.role}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {activeTab === 'stands' ? (
              standAccessLoading ? (
                <div className="border-line/40 bg-surface/72 rounded-2xl border px-5 py-10 text-center">
                  <p className="text-muted animate-pulse text-sm">
                    Stend girişiniz yoxlanılır...
                  </p>
                </div>
              ) : canAccessStands ? (
                <StandDirectory eventId={event.id} />
              ) : (
                <div className="border-line/40 bg-surface/72 rounded-2xl border px-5 py-10 text-center">
                  <ShieldCheck
                    className="text-accent mx-auto"
                    size={30}
                    weight="duotone"
                  />
                  <h2 className="text-ink mt-3 text-base font-semibold">
                    Stend məlumatlarına giriş bağlıdır
                  </h2>
                  <p className="text-muted mx-auto mt-1 max-w-lg text-sm leading-6">
                    Bu tədbirin stendlərinə yalnız təsdiqlənmiş qeydiyyatdan
                    sonra baxa bilərsiniz.
                  </p>
                </div>
              )
            ) : null}
          </div>
        </main>

        <aside className="space-y-5">
          <section className="border-line/40 bg-surface/76 overflow-hidden rounded-3xl border shadow-[0_20px_56px_rgba(122,58,208,0.08)] backdrop-blur-xl">
            <div className="event-map relative grid min-h-56 place-items-center overflow-hidden">
              <span className="bg-deep text-cyan border-cyan/45 relative z-[1] grid size-14 place-items-center rounded-2xl border shadow-[0_18px_40px_rgba(122,58,208,0.3)]">
                <MapPin size={28} weight="fill" />
              </span>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-brand portal-accent-text text-xs font-semibold">
                Məkan və xəritə
              </p>
              <h2 className="text-ink mt-1 text-lg font-semibold">
                {event.venue}
              </h2>
              <p className="text-muted mt-1 text-sm">{event.location}</p>
              <p className="text-muted mt-4 text-xs leading-5">
                {event.mapNote}
              </p>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event.venue}, ${event.location}`)}`}
                target="_blank"
                rel="noreferrer"
                className="border-brand/25 text-brand portal-accent-text hover:bg-brand mt-5 flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors hover:text-white"
              >
                <NavigationArrow size={17} weight="fill" />
                Xəritədə aç
              </a>
            </div>
          </section>

          <section className="border-line/35 bg-surface/72 rounded-3xl border p-5 sm:p-6">
            <p className="text-muted text-xs">Təşkilatçı</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="from-brand to-accent grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold text-white">
                {event.organizer
                  .split(' ')
                  .map((word) => word[0])
                  .join('')
                  .slice(0, 2)}
              </span>
              <div>
                <h2 className="text-ink text-sm font-semibold">
                  {event.organizer}
                </h2>
                <p className="text-muted mt-1 text-[11px] leading-5">
                  {event.organizerDetail}
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {!isPast ? (
        <div className="event-detail-mobile-bar border-line/40 bg-canvas/92 fixed right-0 bottom-0 left-0 z-30 border-t px-4 py-3 backdrop-blur-2xl xl:hidden">
          <div className="mx-auto flex max-w-[720px] items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-muted text-[10px]">Bilet qiyməti</p>
              <p className="text-ink truncate text-lg font-semibold">
                {priceLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRegistrationOpen(true)}
              className="from-deep to-accent flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(122,58,208,0.24)] active:translate-y-px"
            >
              <Ticket size={18} weight="fill" />
              Qeydiyyatdan Keç
            </button>
          </div>
        </div>
      ) : null}

      <RegistrationDialog
        event={event}
        open={registrationOpen}
        onOpenChange={setRegistrationOpen}
        onRegistrationComplete={() => {
          onRegistrationComplete()
          reloadApprovedEvents()
        }}
      />
    </div>
  )
}

type MetadataIcon = typeof CalendarBlank

type EventDetailTab = 'about' | 'agenda' | 'speakers' | 'stands'

const eventDetailTabs: Array<{
  value: EventDetailTab
  label: string
  icon: MetadataIcon
}> = [
  { value: 'about', label: 'Haqqında', icon: Info },
  { value: 'agenda', label: 'Agenda', icon: MicrophoneStage },
  { value: 'speakers', label: 'Spikerlər', icon: UsersThree },
  { value: 'stands', label: 'Stendlər və Sərgilər', icon: Storefront },
]

function MetadataItem({
  icon: Icon,
  label,
  value,
}: {
  icon: MetadataIcon
  label: string
  value: string
}) {
  return (
    <div className="border-line/35 bg-surface/70 flex items-start gap-3 rounded-2xl border p-3.5 backdrop-blur-xl">
      <span className="bg-accent/10 text-brand portal-accent-text grid size-9 shrink-0 place-items-center rounded-xl">
        <Icon size={18} weight="duotone" />
      </span>
      <span className="min-w-0">
        <span className="text-muted block text-[10px] font-medium">
          {label}
        </span>
        <span className="text-ink mt-0.5 block text-xs leading-5 font-semibold">
          {value}
        </span>
      </span>
    </div>
  )
}
