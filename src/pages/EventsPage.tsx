import {
  CalendarDots,
  FunnelSimple,
  MagnifyingGlass,
  Sparkle,
} from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useDeferredValue, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EventCard } from '@/components/events/EventCard'
import { type EventPricing, type EventRecord } from '@/data/events'
import { useApiResource } from '@/hooks/useApiResource'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { publicApi } from '@/services/api'

type EventFilter = 'all' | EventPricing

const filters: Array<{ value: EventFilter; label: string }> = [
  { value: 'all', label: 'Bütün Tədbirlər' },
  { value: 'free', label: 'Ödənişsiz' },
  { value: 'paid', label: 'Ödənişli' },
]

function isEventFilter(value: string | null): value is EventFilter {
  return filters.some((filter) => filter.value === value)
}

export function EventsPage() {
  useDocumentTitle('Tədbirlər | TƏMAS')
  const [searchParams, setSearchParams] = useSearchParams()
  const filterParam = searchParams.get('filter')
  const activeFilter = isEventFilter(filterParam) ? filterParam : 'all'
  const query = searchParams.get('q') ?? ''
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase('az'))

  const {
    data: events,
    loading,
    error,
    reload,
  } = useApiResource<EventRecord[]>((signal) => publicApi.events(signal), [])

  const filteredEvents = useMemo(
    () =>
      (events ?? []).filter((event) => {
        const matchesFilter =
          activeFilter === 'all' || event.pricing === activeFilter
        const searchable =
          `${event.title} ${event.category} ${event.organizer} ${event.venue}`.toLocaleLowerCase(
            'az',
          )
        return matchesFilter && searchable.includes(deferredQuery)
      }),
    [activeFilter, deferredQuery, events],
  )

  function updateParam(key: 'filter' | 'q', value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (!value || (key === 'filter' && value === 'all')) next.delete(key)
      else next.set(key, value)
      return next
    })
  }

  return (
    <div className="events-page">
      <section className="events-catalog-hero border-line/35 overflow-hidden rounded-3xl border">
        <div className="px-5 py-8 sm:px-7 sm:py-10 lg:px-9">
          <div className="grid items-end gap-8 lg:grid-cols-[1fr_0.72fr]">
            <div>
              <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
                <Sparkle size={17} weight="fill" />
                TƏMAS Event Hub
              </p>
              <h1 className="text-ink mt-3 max-w-[760px] text-4xl leading-[1.05] font-semibold tracking-[-0.055em] sm:text-5xl lg:text-6xl">
                Tədbirlər kataloqu
              </h1>
              <p className="text-muted mt-4 max-w-[65ch] text-sm leading-6 sm:text-base">
                Admin və təşkilatçılar tərəfindən yayımlanan konfrans, workshop
                və icma görüşlərini bir yerdən kəşf edin.
              </p>
            </div>

            <label className="border-line/45 bg-surface/82 flex min-h-14 items-center gap-3 rounded-2xl border px-4 shadow-[0_18px_45px_rgba(122,58,208,0.09)] backdrop-blur-xl">
              <MagnifyingGlass className="text-accent" size={22} />
              <span className="sr-only">Tədbir axtar</span>
              <input
                type="search"
                value={query}
                onChange={(event) => updateParam('q', event.target.value)}
                placeholder="Tədbir, təşkilatçı və ya məkan axtar"
                className="text-ink placeholder:text-muted/55 min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-muted flex items-center gap-2 text-xs font-medium">
              <CalendarDots size={17} />
              {filteredEvents.length} tədbir göstərilir
            </p>
            <h2 className="text-ink mt-1 text-2xl font-semibold tracking-[-0.03em]">
              Təşkilatçıların yayımladığı tədbirlər
            </h2>
          </div>

          <div className="portal-nav-scroll flex items-center gap-2 overflow-x-auto pb-1">
            <FunnelSimple className="text-muted mr-1 shrink-0" size={17} />
            {filters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => updateParam('filter', filter.value)}
                aria-pressed={activeFilter === filter.value}
                className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-semibold transition-[background-color,border-color,color,transform] active:translate-y-px ${
                  activeFilter === filter.value
                    ? 'border-brand bg-brand text-white'
                    : 'border-line/45 bg-surface text-muted hover:border-accent hover:text-ink'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="border-line/40 bg-surface/72 mt-6 rounded-3xl border px-5 py-16 text-center">
            <p className="text-muted animate-pulse text-sm">
              Tədbirlər yüklənir...
            </p>
          </div>
        ) : error ? (
          <div className="border-line/40 bg-surface/72 mt-6 rounded-3xl border px-5 py-16 text-center">
            <h2 className="text-ink text-xl font-semibold">{error}</h2>
            <button
              type="button"
              onClick={reload}
              className="border-brand/25 text-brand hover:bg-brand mt-5 min-h-11 rounded-xl border px-4 text-xs font-semibold transition-colors hover:text-white"
            >
              Yenidən cəhd et
            </button>
          </div>
        ) : filteredEvents.length ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filteredEvents.map((event, index) => (
                <EventCard
                  key={event.id}
                  event={event}
                  featured={index === 0 && activeFilter === 'all' && !query}
                />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="border-line/40 bg-surface/72 mt-6 rounded-3xl border px-5 py-16 text-center shadow-[0_18px_50px_rgba(122,58,208,0.06)]">
            <MagnifyingGlass className="text-accent mx-auto" size={34} />
            <h2 className="text-ink mt-4 text-xl font-semibold">
              Uyğun tədbir tapılmadı
            </h2>
            <p className="text-muted mt-2 text-sm">
              Axtarışı qısaldın və ya başqa filtr seçin.
            </p>
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="border-brand/25 text-brand portal-accent-text hover:bg-brand mt-5 min-h-11 rounded-xl border px-4 text-xs font-semibold transition-colors hover:text-white"
            >
              Filtrləri təmizlə
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
