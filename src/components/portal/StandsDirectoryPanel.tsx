import { CalendarDots, Storefront } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { StandDirectory } from '@/components/stands/StandDirectory'
import type { EventRecord } from '@/data/events'
import { useApiResource } from '@/hooks/useApiResource'
import { usePortal } from '@/hooks/usePortal'
import { meApi } from '@/services/api'

const emptyEvents: EventRecord[] = []

export function StandsDirectoryPanel() {
  const { role, allowGuestNetworking } = usePortal()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    data: loadedEvents,
    loading: eventsLoading,
    error: eventsError,
  } = useApiResource<EventRecord[]>(
    (signal) => meApi.approvedEvents(signal),
    [],
  )
  const events = loadedEvents ?? emptyEvents
  const requestedEventSlug = searchParams.get('event') ?? ''
  const selectedEvent =
    events.find((event) => event.id === requestedEventSlug) ?? events[0]
  const selectedEventSlug = selectedEvent?.id ?? ''
  const networkingAvailable = role === 'participant' || allowGuestNetworking

  useEffect(() => {
    if (!selectedEventSlug || requestedEventSlug === selectedEventSlug) return

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('event', selectedEventSlug)
        return next
      },
      { replace: true },
    )
  }, [requestedEventSlug, selectedEventSlug, setSearchParams])

  function selectEvent(eventSlug: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('event', eventSlug)
      return next
    })
  }

  return (
    <section>
      <div className="border-line/35 bg-surface/78 mb-6 grid gap-4 rounded-2xl border p-4 shadow-[0_18px_48px_rgba(4,23,128,0.07)] sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.42fr)] lg:items-end">
        <div className="flex items-start gap-3">
          <span className="from-deep to-accent grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white">
            <Storefront size={22} weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="text-ink truncate text-sm font-bold">
              {selectedEvent?.title ?? 'Tədbir stendləri'}
            </p>
            <p className="text-muted mt-1 text-xs leading-5">
              {selectedEvent
                ? `${selectedEvent.dateLabel} · ${selectedEvent.venue}`
                : 'Stendlərə baxmaq üçün tədbir seçin.'}
            </p>
            <span
              className={`mt-3 inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                networkingAvailable
                  ? 'border-cyan/55 bg-cyan/18 text-deep'
                  : 'border-line/45 bg-canvas/70 text-muted'
              }`}
            >
              {networkingAvailable
                ? '1-on-1 görüşlər aktivdir'
                : 'Stendlərə baxış açıqdır'}
            </span>
          </div>
        </div>

        <label className="min-w-0">
          <span className="text-muted mb-2 flex items-center gap-2 text-[11px] font-bold">
            <CalendarDots className="text-accent" size={16} weight="fill" />
            Tədbir seçin
          </span>
          <select
            value={selectedEventSlug}
            onChange={(event) => selectEvent(event.target.value)}
            disabled={eventsLoading || events.length === 0}
            className="border-line/45 bg-canvas/70 text-ink focus:border-accent focus:ring-accent/15 min-h-12 w-full rounded-xl border px-4 text-sm font-semibold transition outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {eventsLoading ? (
              <option value="">Tədbirlər yüklənir...</option>
            ) : events.length === 0 ? (
              <option value="">Təsdiqlənmiş tədbir tapılmadı</option>
            ) : (
              events.map((event) => (
                <option key={event.eventId ?? event.id} value={event.id}>
                  {event.title}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {eventsError ? (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-300"
        >
          {eventsError}
        </div>
      ) : null}

      {selectedEventSlug ? (
        <StandDirectory key={selectedEventSlug} eventId={selectedEventSlug} />
      ) : !eventsLoading && !eventsError ? (
        <div className="border-line/40 bg-surface/72 rounded-3xl border px-5 py-12 text-center">
          <p className="text-muted text-sm">
            Stendlərinə baxa biləcəyiniz təsdiqlənmiş tədbir tapılmadı.
          </p>
        </div>
      ) : null}
    </section>
  )
}
