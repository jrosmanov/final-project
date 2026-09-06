import {
  ArrowRight,
  CalendarCheck,
  FunnelSimple,
  MagnifyingGlass,
  Storefront,
  Ticket,
} from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useDeferredValue, useMemo, useState, useTransition } from 'react'
import { Link } from 'react-router-dom'
import { MyEventCard } from '@/components/portal/MyEventCard'
import { TicketQrDialog } from '@/components/portal/TicketQrDialog'
import { StandDirectory } from '@/components/stands/StandDirectory'
import type { EventRecord } from '@/data/events'
import type { MyEventRegistration } from '@/data/myEvents'
import { useApiResource } from '@/hooks/useApiResource'
import { meApi } from '@/services/api'

type MyEventsFilter = 'all' | 'current' | 'past'

const filters: Array<{ value: MyEventsFilter; label: string }> = [
  { value: 'all', label: 'Bütün Tədbirlərim' },
  { value: 'current', label: 'Aktiv / Gələcək' },
  { value: 'past', label: 'Keçmiş Tədbirlər' },
]

interface ResolvedRegistration {
  event: EventRecord
  registration: MyEventRegistration
}

export function MyEventsPanel() {
  const { data, loading, error } = useApiResource<ResolvedRegistration[]>(
    (signal) => meApi.myEvents(signal),
    [],
  )
  const resolvedRegistrations = useMemo(() => data ?? [], [data])
  const activeRegistration = resolvedRegistrations.find(
    ({ event, registration }) =>
      event.status === 'active' && registration.ticketActive,
  )
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<MyEventsFilter>('all')
  const [selectedTicket, setSelectedTicket] =
    useState<ResolvedRegistration | null>(null)
  const [isFiltering, startTransition] = useTransition()
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase('az'))
  const reduceMotion = useReducedMotion()

  const registrations = useMemo(() => {
    return resolvedRegistrations.filter(({ event }: ResolvedRegistration) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'past' ? event.status === 'past' : event.status !== 'past')
      const searchable =
        `${event.title} ${event.organizer} ${event.venue}`.toLocaleLowerCase(
          'az',
        )
      return matchesFilter && searchable.includes(deferredQuery)
    })
  }, [deferredQuery, filter, resolvedRegistrations])

  return (
    <section>
      <div className="grid gap-6 xl:grid-cols-[1fr_0.72fr] xl:items-end">
        <div>
          <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
            <CalendarCheck size={17} weight="fill" />
            Şəxsi tədbir kabineti
          </p>
          <h1 className="text-ink mt-2 max-w-[850px] text-3xl leading-[1.08] font-semibold tracking-[-0.045em] sm:text-4xl lg:text-5xl">
            Qatıldığım və Müraciət Etdiyim Tədbirlər
          </h1>
          <p className="text-muted mt-3 max-w-[68ch] text-sm leading-6">
            Giriş biletlərinizi, iştirakçı müraciətlərini və tamamlanan
            tədbirlərinizi bir yerdən idarə edin.
          </p>
        </div>

        <label className="border-line/45 bg-surface/82 flex min-h-14 items-center gap-3 rounded-2xl border px-4 shadow-[0_16px_42px_rgba(122,58,208,0.08)] backdrop-blur-xl">
          <MagnifyingGlass className="text-accent" size={21} />
          <span className="sr-only">Tədbirlərimdə axtar</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tədbir, təşkilatçı və ya məkan axtar"
            className="text-ink placeholder:text-muted/55 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
      </div>

      {activeRegistration ? (
        <section className="active-stands-hub border-cyan/55 bg-surface/84 mt-7 overflow-hidden rounded-3xl border p-4 shadow-[0_24px_68px_rgba(122,58,208,0.12)] sm:p-6 lg:p-7">
          <div className="border-line/30 mb-6 flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="bg-deep text-cyan grid size-11 shrink-0 place-items-center rounded-xl">
                <Storefront size={22} weight="fill" />
              </span>
              <div>
                <p className="text-brand portal-accent-text flex items-center gap-2 text-[11px] font-semibold">
                  <span className="bg-accent size-2 rounded-full shadow-[0_0_0_4px_rgba(179,102,240,0.12)]" />
                  İndi davam edir
                </p>
                <h2 className="text-ink mt-1 text-xl leading-tight font-extrabold tracking-[-0.035em] sm:text-2xl">
                  {activeRegistration.event.title}
                </h2>
              </div>
            </div>
            <Link
              to={`/dashboard/events/${activeRegistration.event.id}`}
              className="border-brand/25 text-brand portal-accent-text hover:bg-brand inline-flex min-h-10 w-fit items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors hover:text-white"
            >
              Tədbir səhifəsi
              <ArrowRight size={16} weight="bold" />
            </Link>
          </div>
          <StandDirectory eventId={activeRegistration.event.id} compact />
        </section>
      ) : null}

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted flex items-center gap-2 text-xs font-medium">
          <Ticket size={17} weight="fill" />
          {registrations.length} qeydiyyat göstərilir
        </p>
        <div
          className="portal-nav-scroll flex items-center gap-2 overflow-x-auto pb-1"
          aria-busy={isFiltering}
        >
          <FunnelSimple className="text-muted mr-1 shrink-0" size={17} />
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => startTransition(() => setFilter(item.value))}
              aria-pressed={filter === item.value}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-semibold transition-[background-color,border-color,color,transform] active:translate-y-px ${
                filter === item.value
                  ? 'border-accent bg-accent text-white shadow-[0_10px_26px_rgba(179,102,240,0.2)]'
                  : 'border-line/45 bg-surface text-muted hover:border-accent hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="border-line/40 bg-surface/72 mt-5 rounded-3xl border px-5 py-14 text-center">
          <p className="text-muted animate-pulse text-sm">
            Qeydiyyatlarınız yüklənir...
          </p>
        </div>
      ) : error ? (
        <div className="border-line/40 bg-surface/72 mt-5 rounded-3xl border px-5 py-14 text-center">
          <p className="text-ink text-sm font-semibold">{error}</p>
        </div>
      ) : registrations.length ? (
        <motion.div
          className="mt-5 grid gap-5 xl:grid-cols-2"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: reduceMotion ? 0 : 0.05 },
            },
          }}
        >
          <AnimatePresence mode="popLayout">
            {registrations.map(({ event, registration }) => (
              <motion.div
                key={event.id}
                layout
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  visible: { opacity: 1, y: 0 },
                }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: reduceMotion ? 0 : 0.24 }}
              >
                <MyEventCard
                  event={event}
                  registration={registration}
                  onShowTicket={() =>
                    setSelectedTicket({ event, registration })
                  }
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="border-line/40 bg-surface/72 mt-5 rounded-3xl border px-5 py-14 text-center">
          <MagnifyingGlass className="text-accent mx-auto" size={32} />
          <h2 className="text-ink mt-3 text-lg font-semibold">
            Uyğun qeydiyyat tapılmadı
          </h2>
          <p className="text-muted mt-1 text-sm">
            Axtarışı qısaldın və ya başqa status filtri seçin.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setFilter('all')
            }}
            className="border-brand/25 text-brand portal-accent-text hover:bg-brand mt-5 min-h-11 rounded-xl border px-4 text-xs font-semibold transition-colors hover:text-white"
          >
            Filtrləri təmizlə
          </button>
        </div>
      )}

      <TicketQrDialog
        event={selectedTicket?.event ?? null}
        registration={selectedTicket?.registration ?? null}
        onClose={() => setSelectedTicket(null)}
      />
    </section>
  )
}
