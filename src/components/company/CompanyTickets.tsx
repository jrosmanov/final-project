import {
  CalendarDots,
  Check,
  CheckCircle,
  EnvelopeSimple,
  MagnifyingGlass,
  MapPin,
  PencilSimple,
  Plus,
  QrCode,
  Seat,
  Sparkle,
  Ticket,
  Trash,
  Trophy,
  UsersThree,
  XCircle,
} from '@phosphor-icons/react'
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useState,
  useTransition,
  type FormEvent,
} from 'react'
import { CompanyModal } from '@/components/company/CompanyModal'
import type {
  CompanyEventOption,
  CompanyEventRecord,
  TicketHolder,
  TicketTier,
  TicketTierInput,
} from '@/context/CompanyPortalContext'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'
import { generateTicketPdf } from '@/utils/ticketPdf'

interface TierDraft {
  eventId: string
  name: string
  price: string
  allocation: string
  privileges: string[]
  active: boolean
}

type TierDraftAction =
  | { type: 'reset'; value: TierDraft }
  | {
      type: 'field'
      field: 'eventId' | 'name' | 'price' | 'allocation'
      value: string
    }
  | { type: 'active'; value: boolean }
  | { type: 'addPrivilege' }
  | { type: 'updatePrivilege'; index: number; value: string }
  | { type: 'removePrivilege'; index: number }

const emptyTier: TierDraft = {
  eventId: '',
  name: '',
  price: '',
  allocation: '',
  privileges: [''],
  active: true,
}

const inputClass =
  'border-line/45 bg-canvas/45 text-ink placeholder:text-muted/55 focus:border-accent focus:ring-accent/15 min-h-11 w-full rounded-xl border px-3.5 text-xs outline-none transition focus:ring-4'

function tierDraftReducer(
  state: TierDraft,
  action: TierDraftAction,
): TierDraft {
  switch (action.type) {
    case 'reset':
      return action.value
    case 'field':
      return { ...state, [action.field]: action.value }
    case 'active':
      return { ...state, active: action.value }
    case 'addPrivilege':
      return { ...state, privileges: [...state.privileges, ''] }
    case 'updatePrivilege':
      return {
        ...state,
        privileges: state.privileges.map((privilege, index) =>
          index === action.index ? action.value : privilege,
        ),
      }
    case 'removePrivilege':
      return {
        ...state,
        privileges:
          state.privileges.length === 1
            ? ['']
            : state.privileges.filter((_, index) => index !== action.index),
      }
  }
}

function tierTone(tier?: TicketTier) {
  const name = tier?.name.toLocaleLowerCase() ?? ''
  if (name.includes('premium') || name.includes('vip')) {
    return 'border-[#f0c979]/45 bg-[#f0c979]/12 text-[#9b6500] dark:text-[#ffd681]'
  }
  if (name.includes('student')) {
    return 'border-cyan/35 bg-cyan/10 text-brand dark:text-cyan'
  }
  return 'border-accent/30 bg-accent/9 text-accent'
}

function formatPrice(price: number) {
  return price === 0 ? 'Ödənişsiz' : `₼${price}`
}

function formatEventDate(date: string) {
  return new Intl.DateTimeFormat('az-AZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function TicketTierBadge({ tier }: { tier?: TicketTier }) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-[9px] font-bold ${tierTone(tier)}`}
    >
      {tier?.name ?? 'Silinmiş növ'}
    </span>
  )
}

function HolderStatus({ holder }: { holder: TicketHolder }) {
  const issued = Boolean(holder.ticketId.trim() && holder.issuedAt)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[9px] font-bold ${
        issued
          ? 'bg-[#26a269]/10 text-[#178050]'
          : 'bg-[#f4a62a]/12 text-[#a96600]'
      }`}
    >
      {issued ? (
        <CheckCircle size={13} weight="fill" />
      ) : (
        <EnvelopeSimple size={13} />
      )}
      {issued ? 'Bilet yazıldı' : 'Gözləmədə'}
    </span>
  )
}

function EventBadge({ event }: { event?: CompanyEventRecord }) {
  return (
    <span className="border-brand/15 bg-brand/7 text-deep dark:text-cyan inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[8px] font-bold">
      <CalendarDots className="shrink-0" size={12} weight="duotone" />
      <span className="truncate">{event?.title ?? 'Silinmiş tədbir'}</span>
    </span>
  )
}

export function CompanyTickets() {
  const {
    events,
    ticketTiers,
    ticketHolders,
    addTicketTier,
    updateTicketTier,
    addTicketHolder,
    markTicketDelivered,
    loadEventOptions,
  } = useCompanyPortal()
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [selectedEventId, setSelectedEventId] = useState('all')
  const [tierFilter, setTierFilter] = useState('all')
  const [tierModalOpen, setTierModalOpen] = useState(false)
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [ticketEventOptions, setTicketEventOptions] = useState<
    CompanyEventOption[]
  >([])
  const [ticketEventsLoading, setTicketEventsLoading] = useState(false)
  const [ticketEventsError, setTicketEventsError] = useState('')
  const [editingTier, setEditingTier] = useState<TicketTier | null>(null)
  const [ticketEventId, setTicketEventId] = useState('')
  const [ticketTierId, setTicketTierId] = useState('')
  const [toast, setToast] = useState<
    { tone: 'success' | 'error'; message: string } | undefined
  >()
  const [draft, dispatchDraft] = useReducer(tierDraftReducer, emptyTier)
  const [isGenerating, startTicketTransition] = useTransition()
  useDocumentTitle('Biletlər | Şirkət paneli')

  useEffect(() => {
    if (!ticketModalOpen) return

    const controller = new AbortController()

    void loadEventOptions(controller.signal)
      .then((options) => {
        if (controller.signal.aborted) return
        setTicketEventOptions(options)
        setTicketEventId((current) =>
          options.some((event) => event.id === current)
            ? current
            : (options[0]?.id ?? ''),
        )
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') {
          return
        }
        const message =
          caught instanceof ApiError
            ? caught.message
            : 'Tədbirləri yükləmək mümkün olmadı.'
        setTicketEventsError(message)
        setToast({ tone: 'error', message })
      })
      .finally(() => {
        if (!controller.signal.aborted) setTicketEventsLoading(false)
      })

    return () => controller.abort()
  }, [ticketModalOpen, loadEventOptions])

  const eventById = useMemo(
    () => new Map(events.map((event) => [event.id, event])),
    [events],
  )
  const tierById = useMemo(
    () => new Map(ticketTiers.map((tier) => [tier.id, tier])),
    [ticketTiers],
  )
  const selectedEvent =
    selectedEventId === 'all' ? undefined : eventById.get(selectedEventId)
  const visibleTiers = ticketTiers.filter(
    (tier) => selectedEventId === 'all' || tier.eventId === selectedEventId,
  )
  const visibleHolders = ticketHolders.filter(
    (holder) => selectedEventId === 'all' || holder.eventId === selectedEventId,
  )
  const activeTicketTiers = ticketTiers.filter(
    (tier) => tier.active && tier.eventId === ticketEventId,
  )
  const filteredHolders = useMemo(() => {
    const query = deferredSearch.trim().toLocaleLowerCase('az')
    return ticketHolders.filter((holder) => {
      if (selectedEventId !== 'all' && holder.eventId !== selectedEventId) {
        return false
      }
      const matchesSearch =
        !query ||
        holder.name.toLocaleLowerCase('az').includes(query) ||
        holder.email.toLocaleLowerCase('az').includes(query) ||
        holder.ticketId.toLocaleLowerCase('az').includes(query)
      return (
        matchesSearch && (tierFilter === 'all' || holder.tierId === tierFilter)
      )
    })
  }, [deferredSearch, selectedEventId, ticketHolders, tierFilter])

  const allocatedSeats = visibleTiers.reduce(
    (total, tier) => total + tier.allocation,
    0,
  )
  const sentTickets = visibleHolders.filter(
    (holder) => holder.deliveryStatus === 'sent',
  ).length

  function openNewTier() {
    setEditingTier(null)
    dispatchDraft({
      type: 'reset',
      value: {
        ...emptyTier,
        eventId:
          selectedEventId === 'all' ? (events[0]?.id ?? '') : selectedEventId,
      },
    })
    setTierModalOpen(true)
  }

  function openNewTicket() {
    setTicketEventOptions([])
    setTicketEventsLoading(true)
    setTicketEventsError('')
    setTicketEventId(selectedEventId === 'all' ? '' : selectedEventId)
    setTicketTierId('')
    setTicketModalOpen(true)
  }

  function openTierEdit(tier: TicketTier) {
    setEditingTier(tier)
    dispatchDraft({
      type: 'reset',
      value: {
        eventId: tier.eventId,
        name: tier.name,
        price: String(tier.price),
        allocation: String(tier.allocation),
        privileges: [...tier.privileges],
        active: tier.active,
      },
    })
    setTierModalOpen(true)
  }

  function saveTier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const tier: TicketTierInput = {
      eventId: draft.eventId,
      name: draft.name.trim(),
      price: Math.max(0, Number(draft.price)),
      allocation: Math.max(1, Number(draft.allocation)),
      privileges: draft.privileges.map((item) => item.trim()).filter(Boolean),
      active: draft.active,
    }
    if (editingTier) void updateTicketTier(editingTier.id, tier)
    else void addTicketTier(tier)
    setTierModalOpen(false)
    setToast({
      tone: 'success',
      message: editingTier
        ? `${tier.name} bilet növü yeniləndi.`
        : `${tier.name} bilet növü yaradıldı.`,
    })
  }

  function createAndSendTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const nameValue = formData.get('name')
    const emailValue = formData.get('email')
    const tierValue = formData.get('tierId')
    const eventValue = formData.get('eventId')
    if (
      typeof nameValue !== 'string' ||
      typeof emailValue !== 'string' ||
      typeof tierValue !== 'string' ||
      typeof eventValue !== 'string'
    ) {
      return
    }
    const name = nameValue.trim()
    const email = emailValue.trim()
    const tierId = tierValue
    const eventRecord = eventById.get(eventValue)
    const tier = tierById.get(tierId)
    if (!tier || !eventRecord || tier.eventId !== eventRecord.id) {
      setToast({
        tone: 'error',
        message: 'Tədbir və ya bilet növü etibarsızdır. Yenidən seçin.',
      })
      return
    }

    startTicketTransition(async () => {
      let ticketCreated = false
      try {
        const holder = await addTicketHolder({
          eventId: eventRecord.id,
          name,
          email,
          tierId,
        })
        ticketCreated = true
        await generateTicketPdf(holder, tier, eventRecord)
        await new Promise((resolve) => window.setTimeout(resolve, 650))
        await markTicketDelivered(holder.id)
        form.reset()
        setTicketModalOpen(false)
        setToast({
          tone: 'success',
          message: `PDF endirildi və ${email} ünvanına göndərildi.`,
        })
      } catch (caught) {
        setToast({
          tone: 'error',
          message: ticketCreated
            ? 'Bilet yaradıldı, lakin PDF ixracı tamamlanmadı. Yenidən cəhd edin.'
            : caught instanceof ApiError
              ? caught.message
              : 'Bileti yaratmaq mümkün olmadı. Yenidən cəhd edin.',
        })
      }
    })
  }

  return (
    <section className="min-w-0">
      {toast ? (
        <div
          className={`fixed top-24 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-2xl border px-4 py-3 shadow-[0_18px_55px_rgba(4,23,128,0.2)] sm:right-6 ${
            toast.tone === 'success'
              ? 'border-[#26a269]/25 bg-[#effbf5] text-[#12643e]'
              : 'border-[#e45050]/25 bg-[#fff3f3] text-[#9b2424]'
          }`}
          role="status"
        >
          {toast.tone === 'success' ? (
            <CheckCircle className="mt-0.5 shrink-0" size={18} weight="fill" />
          ) : (
            <XCircle className="mt-0.5 shrink-0" size={18} weight="fill" />
          )}
          <p className="text-xs leading-5 font-semibold">{toast.message}</p>
          <button
            type="button"
            onClick={() => setToast(undefined)}
            className="ml-1 shrink-0 cursor-pointer opacity-60 hover:opacity-100"
            aria-label="Bildirişi bağla"
          >
            ×
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
            Bilet əməliyyatları
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Biletlər və giriş hüquqları
          </h2>
          <p className="text-muted mt-2 max-w-[70ch] text-sm leading-6">
            Bilet növlərini, imtiyazları və sahibləri bir yerdən idarə edin;
            fərdi QR biletini PDF kimi yaradıb göndərin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNewTier}
            className="border-line/45 bg-surface text-ink hover:border-accent flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors"
          >
            <Plus size={17} weight="bold" />
            Yeni növ
          </button>
          <button
            type="button"
            onClick={openNewTicket}
            className="from-deep to-brand hover:to-accent flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r px-4 text-xs font-bold text-white shadow-[0_12px_30px_rgba(0,56,161,0.24)] transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(0,56,161,0.3)]"
          >
            <Ticket size={18} weight="fill" />
            Yeni bilet yarat
          </button>
        </div>
      </div>

      <div className="border-accent/25 bg-surface relative mt-6 overflow-hidden rounded-3xl border p-4 sm:p-5">
        <div className="from-deep/8 to-cyan/12 pointer-events-none absolute inset-0 bg-gradient-to-r" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="from-deep to-accent text-cyan grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br shadow-[0_10px_26px_rgba(4,23,128,0.18)]">
              <Trophy size={23} weight="duotone" />
            </span>
            <div className="min-w-0">
              <p className="text-accent text-[9px] font-bold tracking-[0.14em] uppercase">
                Aktiv iş sahəsi
              </p>
              <p className="text-ink mt-1 truncate text-sm font-bold">
                {selectedEvent?.title ?? 'Bütün tədbirlər və yarışlar'}
              </p>
              <p className="text-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px]">
                {selectedEvent ? (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDots size={12} />{' '}
                      {formatEventDate(selectedEvent.date)}
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <MapPin className="shrink-0" size={12} />
                      <span className="truncate">{selectedEvent.venue}</span>
                    </span>
                  </>
                ) : (
                  'Metriklər, növlər və biletlər ümumi nəticədə göstərilir.'
                )}
              </p>
            </div>
          </div>
          <label className="min-w-0 lg:w-[340px]">
            <span className="text-ink mb-2 block text-[9px] font-bold tracking-[0.1em] uppercase">
              Tədbir / Yarış seçimi
            </span>
            <select
              value={selectedEventId}
              onChange={(event) => {
                setSelectedEventId(event.target.value)
                setTierFilter('all')
              }}
              className={`${inputClass} bg-surface cursor-pointer font-semibold`}
            >
              <option value="all">Bütün Tədbirlər</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          {
            label: 'Aktiv bilet növləri',
            value: visibleTiers.filter((tier) => tier.active).length,
            icon: Sparkle,
            accent: 'bg-accent/10 text-accent',
          },
          {
            label: 'Ayrılmış yerlər',
            value: allocatedSeats,
            icon: Seat,
            accent: 'bg-cyan/12 text-brand dark:text-cyan',
          },
          {
            label: 'Göndərilən biletlər',
            value: sentTickets,
            icon: EnvelopeSimple,
            accent: 'bg-[#26a269]/10 text-[#178050]',
          },
        ].map((metric) => {
          const Icon = metric.icon
          return (
            <div
              key={metric.label}
              className="border-line/30 bg-surface flex min-w-0 items-center gap-4 rounded-2xl border p-4"
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-2xl ${metric.accent}`}
              >
                <Icon size={21} weight="duotone" />
              </span>
              <div className="min-w-0">
                <p className="text-ink text-2xl font-bold tracking-[-0.04em]">
                  {metric.value}
                </p>
                <p className="text-muted truncate text-[10px]">
                  {metric.label}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-muted text-[9px] font-bold tracking-[0.14em] uppercase">
            Konfiqurasiya
          </p>
          <h3 className="text-ink mt-1 text-xl font-bold tracking-[-0.035em]">
            Bilet növləri və imtiyazlar
          </h3>
        </div>
        <p className="text-muted hidden text-[10px] sm:block">
          {visibleTiers.length} bilet növü
        </p>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {visibleTiers.map((tier) => {
          const assigned = ticketHolders.filter(
            (holder) =>
              holder.tierId === tier.id && holder.eventId === tier.eventId,
          ).length
          const fill = Math.min(100, (assigned / tier.allocation) * 100)
          return (
            <article
              key={tier.id}
              className="border-line/35 bg-surface group relative min-w-0 overflow-hidden rounded-3xl border p-5 transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-[#059fd2]/45 hover:shadow-[0_18px_46px_rgba(4,23,128,0.1)]"
            >
              <div className="from-deep via-brand to-accent absolute inset-x-0 top-0 h-1 bg-gradient-to-r" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-ink truncate text-lg font-bold tracking-[-0.035em]">
                      {tier.name}
                    </h4>
                    <span
                      className={`rounded-full px-2 py-1 text-[8px] font-bold uppercase ${
                        tier.active
                          ? 'bg-[#26a269]/10 text-[#178050]'
                          : 'bg-line/30 text-muted'
                      }`}
                    >
                      {tier.active ? 'Aktiv' : 'Deaktiv'}
                    </span>
                  </div>
                  <p className="text-accent mt-2 text-2xl font-bold">
                    {formatPrice(tier.price)}
                  </p>
                  <div className="mt-2 max-w-52">
                    <EventBadge event={eventById.get(tier.eventId)} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTierEdit(tier)}
                  className="border-line/40 text-muted hover:border-accent hover:text-accent grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border transition-colors"
                  aria-label={`${tier.name} bilet növünü redaktə et`}
                >
                  <PencilSimple size={17} weight="bold" />
                </button>
              </div>

              <div className="border-line/25 mt-5 border-t pt-4">
                <p className="text-muted text-[9px] font-bold tracking-[0.12em] uppercase">
                  Daxil olan imtiyazlar
                </p>
                <ul className="mt-3 space-y-2.5">
                  {tier.privileges.map((privilege) => (
                    <li
                      key={privilege}
                      className="text-ink/78 flex items-start gap-2 text-[10px] leading-5"
                    >
                      <span className="bg-cyan/14 text-accent mt-0.5 grid size-4 shrink-0 place-items-center rounded-full">
                        <Check size={10} weight="bold" />
                      </span>
                      {privilege}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                <div className="text-muted mb-2 flex items-center justify-between text-[9px]">
                  <span>{assigned} təyin edilib</span>
                  <span>{tier.allocation} yer</span>
                </div>
                <div className="bg-line/25 h-1.5 overflow-hidden rounded-full">
                  <div
                    className="from-accent to-cyan h-full rounded-full bg-gradient-to-r"
                    style={{ width: `${fill}%` }}
                  />
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {visibleTiers.length === 0 ? (
        <div className="border-line/35 bg-surface mt-4 rounded-3xl border px-5 py-12 text-center">
          <Ticket className="text-accent/45 mx-auto" size={36} />
          <p className="text-ink mt-3 text-sm font-bold">
            Bu tədbir üçün bilet növü yoxdur
          </p>
          <button
            type="button"
            onClick={openNewTier}
            className="text-accent hover:text-brand mt-3 cursor-pointer text-[10px] font-bold"
          >
            İlk bilet növünü yaradın
          </button>
        </div>
      ) : null}

      <div className="border-line/35 bg-surface mt-8 min-w-0 overflow-hidden rounded-3xl border">
        <div className="border-line/25 flex flex-col gap-4 border-b p-4 sm:p-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-muted text-[9px] font-bold tracking-[0.14em] uppercase">
              Verilmiş biletlər
            </p>
            <h3 className="text-ink mt-1 text-xl font-bold tracking-[-0.035em]">
              Bilet sahibləri
            </h3>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto">
            <label className="relative min-w-0 sm:min-w-72">
              <span className="sr-only">Ad, email və ya seriya üzrə axtar</span>
              <MagnifyingGlass
                className="text-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                size={17}
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ad, email və ya seriya axtar..."
                className={`${inputClass} pl-10`}
              />
            </label>
            <select
              value={tierFilter}
              onChange={(event) => setTierFilter(event.target.value)}
              className={`${inputClass} cursor-pointer sm:w-48`}
              aria-label="Bilet növünə görə filtr"
            >
              <option value="all">Bütün növlər</option>
              {visibleTiers.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.name}
                  {selectedEventId === 'all'
                    ? ` — ${eventById.get(tier.eventId)?.title ?? 'Tədbir'}`
                    : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="hidden xl:block">
          <div className="grid grid-cols-[minmax(150px,1.3fr)_minmax(115px,.9fr)_minmax(100px,.75fr)_minmax(125px,.85fr)_100px_104px] gap-3 bg-[#041780]/[0.035] px-5 py-3 text-[8px] font-bold tracking-[0.12em] text-[#66719c] uppercase dark:text-white/55">
            <span>Ad / Email</span>
            <span>Tədbir / Yarış</span>
            <span>Bilet növü</span>
            <span>Seriya kodu</span>
            <span>Verilmə tarixi</span>
            <span>Status</span>
          </div>
          {filteredHolders.map((holder) => {
            const tier = tierById.get(holder.tierId)
            const holderEvent = eventById.get(holder.eventId)
            return (
              <div
                key={holder.id}
                className="border-line/20 grid grid-cols-[minmax(150px,1.3fr)_minmax(115px,.9fr)_minmax(100px,.75fr)_minmax(125px,.85fr)_100px_104px] items-center gap-3 border-t px-5 py-4 first:border-t-0"
              >
                <div className="min-w-0">
                  <p className="text-ink truncate text-xs font-semibold">
                    {holder.name}
                  </p>
                  <p className="text-muted mt-1 truncate text-[9px]">
                    {holder.email}
                  </p>
                </div>
                <div className="min-w-0">
                  <EventBadge event={holderEvent} />
                </div>
                <div>
                  <TicketTierBadge tier={tier} />
                </div>
                <p className="text-ink truncate font-mono text-[10px] font-semibold">
                  {holder.ticketId}
                </p>
                <p className="text-muted text-[9px] leading-4">
                  {holder.issuedAt}
                </p>
                <div>
                  <HolderStatus holder={holder} />
                </div>
              </div>
            )
          })}
        </div>

        <div className="divide-line/20 divide-y xl:hidden">
          {filteredHolders.map((holder) => {
            const tier = tierById.get(holder.tierId)
            const holderEvent = eventById.get(holder.eventId)
            return (
              <article key={holder.id} className="p-4">
                <div className="flex items-start gap-3">
                  <span className="from-deep to-accent grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-[10px] font-bold text-white">
                    {holder.name
                      .split(' ')
                      .map((part) => part[0])
                      .join('')
                      .slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-ink truncate text-xs font-semibold">
                      {holder.name}
                    </p>
                    <p className="text-muted mt-1 truncate text-[9px]">
                      {holder.email}
                    </p>
                  </div>
                  <HolderStatus holder={holder} />
                </div>
                <div className="mt-3 max-w-full">
                  <EventBadge event={holderEvent} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <TicketTierBadge tier={tier} />
                  <p className="text-ink font-mono text-[9px] font-semibold">
                    {holder.ticketId}
                  </p>
                  <p className="text-muted w-full text-[9px]">
                    {holder.issuedAt}
                  </p>
                </div>
              </article>
            )
          })}
        </div>

        {filteredHolders.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <UsersThree className="text-accent/45 mx-auto" size={36} />
            <p className="text-ink mt-3 text-sm font-bold">Nəticə tapılmadı</p>
            <p className="text-muted mt-1 text-[10px]">
              Axtarışı və ya bilet növü filtrini dəyişin.
            </p>
          </div>
        ) : null}
      </div>

      <CompanyModal
        open={tierModalOpen}
        onOpenChange={setTierModalOpen}
        title={editingTier ? 'Bilet növünü redaktə edin' : 'Yeni bilet növü'}
        description="Qiyməti, yer sayını və bu biletə daxil olan imtiyazları müəyyən edin."
        size="lg"
      >
        <form onSubmit={saveTier} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="text-ink mb-2 block text-[10px] font-semibold">
                Tədbir / Yarış
              </span>
              <select
                required
                disabled={Boolean(editingTier)}
                value={draft.eventId}
                onChange={(event) =>
                  dispatchDraft({
                    type: 'field',
                    field: 'eventId',
                    value: event.target.value,
                  })
                }
                className={`${inputClass} cursor-pointer disabled:cursor-not-allowed disabled:opacity-65`}
              >
                <option value="" disabled>
                  Tədbir və ya yarışı seçin
                </option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="sm:col-span-2">
              <span className="text-ink mb-2 block text-[10px] font-semibold">
                Bilet növünün adı
              </span>
              <input
                required
                value={draft.name}
                onChange={(event) =>
                  dispatchDraft({
                    type: 'field',
                    field: 'name',
                    value: event.target.value,
                  })
                }
                placeholder="Məsələn, Premium / VIP"
                className={inputClass}
              />
            </label>
            <label>
              <span className="text-ink mb-2 block text-[10px] font-semibold">
                Qiymət (₼)
              </span>
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={draft.price}
                onChange={(event) =>
                  dispatchDraft({
                    type: 'field',
                    field: 'price',
                    value: event.target.value,
                  })
                }
                placeholder="0"
                className={inputClass}
              />
            </label>
            <label>
              <span className="text-ink mb-2 block text-[10px] font-semibold">
                Ümumi yer sayı
              </span>
              <input
                required
                min="1"
                type="number"
                value={draft.allocation}
                onChange={(event) =>
                  dispatchDraft({
                    type: 'field',
                    field: 'allocation',
                    value: event.target.value,
                  })
                }
                placeholder="100"
                className={inputClass}
              />
            </label>
          </div>

          <fieldset>
            <div className="flex items-center justify-between gap-3">
              <legend className="text-ink text-[10px] font-semibold">
                İmtiyazlar
              </legend>
              <button
                type="button"
                onClick={() => dispatchDraft({ type: 'addPrivilege' })}
                className="text-accent hover:text-brand flex cursor-pointer items-center gap-1 text-[10px] font-bold"
              >
                <Plus size={13} weight="bold" /> Yeni sətir
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              {draft.privileges.map((privilege, index) => (
                <div key={index} className="flex min-w-0 gap-2">
                  <input
                    required
                    value={privilege}
                    onChange={(event) =>
                      dispatchDraft({
                        type: 'updatePrivilege',
                        index,
                        value: event.target.value,
                      })
                    }
                    placeholder="Məsələn, VIP Lounge girişi"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      dispatchDraft({ type: 'removePrivilege', index })
                    }
                    className="border-line/40 text-muted grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border transition-colors hover:border-[#e45050]/45 hover:text-[#d43d3d]"
                    aria-label={`${index + 1}-ci imtiyazı sil`}
                  >
                    <Trash size={16} />
                  </button>
                </div>
              ))}
            </div>
          </fieldset>

          <label className="border-line/30 bg-canvas/45 flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4">
            <span>
              <span className="text-ink block text-xs font-semibold">
                Aktiv satış statusu
              </span>
              <span className="text-muted mt-1 block text-[9px]">
                Aktiv növlər yeni bilet yaradılarkən seçimdə görünür.
              </span>
            </span>
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) =>
                dispatchDraft({ type: 'active', value: event.target.checked })
              }
              className="accent-accent size-5 cursor-pointer"
            />
          </label>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setTierModalOpen(false)}
              className="border-line/45 text-muted hover:text-ink min-h-11 cursor-pointer rounded-xl border px-4 text-xs font-bold transition-colors"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              className="bg-deep hover:bg-brand min-h-11 cursor-pointer rounded-xl px-5 text-xs font-bold text-white transition-colors"
            >
              {editingTier ? 'Dəyişiklikləri saxla' : 'Bilet növünü yarat'}
            </button>
          </div>
        </form>
      </CompanyModal>

      <CompanyModal
        open={ticketModalOpen}
        onOpenChange={setTicketModalOpen}
        title="Yeni bilet yaradın"
        description="Məlumatları daxil edin. Sistem QR kodlu PDF bileti endirəcək və email göndərişini simulyasiya edəcək."
      >
        <form onSubmit={createAndSendTicket} className="space-y-4">
          <div className="border-accent/25 from-deep to-brand relative overflow-hidden rounded-2xl border bg-gradient-to-br p-4 text-white">
            <div className="bg-cyan/15 absolute -top-10 -right-8 size-32 rounded-full" />
            <div className="relative flex items-center gap-3">
              <span className="bg-cyan/14 text-cyan grid size-11 place-items-center rounded-xl">
                <QrCode size={24} weight="duotone" />
              </span>
              <div>
                <p className="text-xs font-bold">QR kodlu rəqəmsal bilet</p>
                <p className="mt-1 text-[9px] text-white/60">
                  Çapa uyğun PDF • Unikal seriya • Təhlükəsiz yoxlama
                </p>
              </div>
            </div>
          </div>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Tədbir / Yarış seçimi
            </span>
            <select
              required
              name="eventId"
              disabled={
                ticketEventsLoading ||
                Boolean(ticketEventsError) ||
                ticketEventOptions.length === 0
              }
              value={ticketEventId}
              onChange={(event) => {
                setTicketEventId(event.target.value)
                setTicketTierId('')
              }}
              className={`${inputClass} cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <option value="" disabled>
                {ticketEventsLoading
                  ? 'Tədbirlər yüklənir...'
                  : ticketEventsError
                    ? 'Tədbirləri yükləmək mümkün olmadı'
                    : ticketEventOptions.length === 0
                      ? 'Tədbir tapılmadı'
                      : 'Tədbir və ya yarışı seçin'}
              </option>
              {ticketEventOptions.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
            {ticketEventsError ? (
              <span
                role="alert"
                className="mt-2 block text-[9px] font-semibold text-[#b42318]"
              >
                {ticketEventsError}
              </span>
            ) : null}
          </label>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Ad / Soyad
            </span>
            <input
              required
              name="name"
              autoComplete="name"
              placeholder="İştirakçının tam adı"
              className={inputClass}
            />
          </label>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Email
            </span>
            <input
              required
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.az"
              className={inputClass}
            />
          </label>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Bilet növü
            </span>
            <select
              required
              name="tierId"
              value={ticketTierId}
              onChange={(event) => setTicketTierId(event.target.value)}
              className={`${inputClass} cursor-pointer`}
            >
              <option value="" disabled>
                Bilet növünü seçin
              </option>
              {activeTicketTiers.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.name} — {formatPrice(tier.price)}
                </option>
              ))}
            </select>
            {ticketEventId && activeTicketTiers.length === 0 ? (
              <span className="mt-2 block text-[9px] font-semibold text-[#b06a00]">
                Bu tədbir üçün aktiv bilet növü yoxdur.
              </span>
            ) : null}
          </label>
          <button
            type="submit"
            disabled={
              isGenerating ||
              ticketEventsLoading ||
              Boolean(ticketEventsError) ||
              !ticketEventId ||
              activeTicketTiers.length === 0
            }
            className="from-deep to-accent flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-4 text-xs font-bold text-white shadow-[0_12px_32px_rgba(0,56,161,0.23)] transition-opacity disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isGenerating ? (
              <span className="border-cyan size-4 animate-spin rounded-full border-2 border-t-transparent" />
            ) : (
              <EnvelopeSimple size={18} weight="bold" />
            )}
            {isGenerating
              ? 'PDF hazırlanır və göndərilir...'
              : 'Bileti Yaradın və Email-ə PDF Göndərin'}
          </button>
        </form>
      </CompanyModal>
    </section>
  )
}
