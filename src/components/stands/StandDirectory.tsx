import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowRight,
  Buildings,
  CalendarCheck,
  CaretDown,
  CheckCircle,
  Clock,
  EnvelopeSimple,
  Globe,
  GridFour,
  ListDashes,
  LockKey,
  MagnifyingGlass,
  MapPin,
  Package,
  PaperPlaneTilt,
  Phone,
  Storefront,
  UserCircle,
  X,
} from '@phosphor-icons/react'
import {
  useDeferredValue,
  useMemo,
  useState,
  useTransition,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import type { MeetingLocationPreference } from '@/context/PortalContext'
import {
  hallsFromStands,
  standCategories,
  type StandCategory,
  type StandHall,
  type StandRecord,
} from '@/data/stands'
import { useApiResource } from '@/hooks/useApiResource'
import { useAuth } from '@/hooks/useAuth'
import { useBasePath } from '@/hooks/useBasePath'
import { usePortal } from '@/hooks/usePortal'
import { meApi } from '@/services/api'

type DirectoryView = 'grid' | 'hierarchy'

interface StandDirectoryProps {
  eventId: string
  compact?: boolean
}

const categoryStyles: Record<StandCategory, string> = {
  Texnologiya: 'border-accent/35 bg-accent/12 text-brand portal-accent-text',
  'Kənd Təsərrüfatı': 'border-cyan/55 bg-cyan/22 text-deep dark:text-cyan',
  Reklam: 'border-brand/25 bg-brand/8 text-brand portal-accent-text',
  'Maliyyə & B2B': 'border-deep/20 bg-deep/8 text-deep dark:text-cyan',
}

const searchNormalizer = /[#\s]/g
const meetingTimes = [
  '11:00',
  '11:30',
  '12:00',
  '14:00',
  '14:30',
  '15:00',
  '16:10',
]
const meetingLocationLabels: Record<MeetingLocationPreference, string> = {
  'my-stand': 'Mənim stəndimdə',
  'their-stand': 'Sənin stəndində',
}

interface MeetingRequestSelection {
  proposedTime: string
  location: MeetingLocationPreference
}

function isStandOwnedBy(stand: StandRecord | null, userId: string | null) {
  return Boolean(stand && userId && stand.participantId === userId)
}

export function StandDirectory({
  eventId,
  compact = false,
}: StandDirectoryProps) {
  const { role, allowGuestNetworking, sendStandMeetingRequest } = usePortal()
  const { account } = useAuth()
  const currentUserId = account?.type === 'user' ? account.id : null
  const {
    data: loadedStands,
    loading: standsLoading,
    error: standsError,
  } = useApiResource<StandRecord[]>(
    (signal) => meApi.eventStands(eventId, signal),
    [eventId],
    { enabled: Boolean(eventId) },
  )
  const eventStands = useMemo(() => loadedStands ?? [], [loadedStands])
  const standHalls = useMemo(() => hallsFromStands(eventStands), [eventStands])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<StandCategory | 'Hamısı'>('Hamısı')
  const [hall, setHall] = useState<StandHall>('Hamısı')
  const [view, setView] = useState<DirectoryView>(
    compact ? 'grid' : 'hierarchy',
  )
  const [selectedStand, setSelectedStand] = useState<StandRecord | null>(null)
  const [submittedMeeting, setSubmittedMeeting] =
    useState<MeetingRequestSelection | null>(null)
  const [openCategories, setOpenCategories] = useState<Set<StandCategory>>(
    () => new Set(standCategories),
  )
  const defaultOpenHalls = useMemo(
    () =>
      new Set(
        standCategories.flatMap((categoryName) =>
          standHalls.map((hallName) => `${categoryName}:${hallName}`),
        ),
      ),
    [standHalls],
  )
  const [openHalls, setOpenHalls] = useState<Set<string> | null>(null)
  const visibleOpenHalls = openHalls ?? defaultOpenHalls
  const [isFiltering, startTransition] = useTransition()
  const deferredQuery = useDeferredValue(
    query.trim().toLocaleLowerCase('az').replace(searchNormalizer, ''),
  )

  const filteredStands = useMemo(
    () =>
      eventStands.filter((stand) => {
        const matchesCategory =
          category === 'Hamısı' || stand.category === category
        const matchesHall = hall === 'Hamısı' || stand.hall === hall
        const searchable = [
          stand.id,
          stand.company,
          stand.category,
          stand.hall,
          ...stand.products,
        ]
          .join(' ')
          .toLocaleLowerCase('az')
          .replace(searchNormalizer, '')

        return (
          matchesCategory && matchesHall && searchable.includes(deferredQuery)
        )
      }),
    [category, deferredQuery, eventStands, hall],
  )

  const visibleCategories = useMemo(
    () =>
      standCategories
        .map((name) => ({
          name,
          stands: filteredStands.filter((stand) => stand.category === name),
        }))
        .filter((group) => group.stands.length > 0),
    [filteredStands],
  )

  function toggleCategory(name: StandCategory) {
    setOpenCategories((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  function toggleHall(categoryName: StandCategory, hall: string) {
    const key = `${categoryName}:${hall}`
    setOpenHalls((current) => {
      const next = new Set(current ?? defaultOpenHalls)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function openStand(stand: StandRecord) {
    setSubmittedMeeting(null)
    setSelectedStand(stand)
  }

  return (
    <section
      className={
        compact ? 'stand-directory stand-directory-compact' : 'stand-directory'
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
            <Storefront size={18} weight="fill" />
            {compact ? 'Canlı sərgi naviqasiyası' : 'Sərgi kataloqu'}
          </p>
          <h2 className="text-ink mt-1 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
            Tədbir Stendləri Mərkəzi
          </h2>
          <p className="text-muted mt-2 max-w-[68ch] text-sm leading-6">
            Stend nömrəsi, şirkət və ya kateqoriya ilə axtarın. Zal üzrə
            istiqaməti və əlaqə məlumatlarını bir baxışda görün.
          </p>
        </div>

        <div
          className="border-line/40 bg-canvas/72 inline-flex w-fit rounded-xl border p-1"
          aria-label="Görünüş seçimi"
        >
          <ViewButton
            active={view === 'grid'}
            label="Kartlar"
            icon={GridFour}
            onClick={() => setView('grid')}
          />
          <ViewButton
            active={view === 'hierarchy'}
            label="Zal üzrə"
            icon={ListDashes}
            onClick={() => setView('hierarchy')}
          />
        </div>
      </div>

      <div className="mt-5 grid min-w-0 gap-3 lg:grid-cols-[minmax(260px,0.72fr)_minmax(0,1.4fr)]">
        <label className="border-line/45 bg-surface flex min-h-12 min-w-0 items-center gap-3 rounded-xl border px-4 shadow-[0_12px_34px_rgba(122,58,208,0.06)]">
          <MagnifyingGlass className="text-accent" size={20} />
          <span className="sr-only">Stend axtar</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="#A-12, şirkət və ya kateqoriya"
            className="text-ink placeholder:text-muted/55 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>

        <label className="relative block min-w-0 sm:hidden">
          <span className="sr-only">Kateqoriya seçin</span>
          <select
            value={category}
            onChange={(event) => {
              const nextCategory = event.target.value as typeof category
              startTransition(() => setCategory(nextCategory))
            }}
            aria-busy={isFiltering}
            className="min-h-12 w-full min-w-0 appearance-none rounded-xl border border-[#52d2e3]/50 bg-[#041780] py-3 pr-11 pl-4 text-sm font-semibold text-white [color-scheme:dark] outline-none focus:border-[#52d2e3] focus:ring-2 focus:ring-[#52d2e3]/25"
          >
            {(['Hamısı', ...standCategories] as const).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <CaretDown
            className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#52d2e3]"
            size={16}
            weight="bold"
            aria-hidden="true"
          />
        </label>

        <div
          className="portal-nav-scroll hidden min-w-0 items-center gap-2 overflow-x-auto pb-1 sm:flex"
          aria-busy={isFiltering}
        >
          {(['Hamısı', ...standCategories] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => startTransition(() => setCategory(item))}
              className={`min-h-11 shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,transform] active:translate-y-px ${
                category === item
                  ? 'border-accent bg-accent text-white shadow-[0_10px_24px_rgba(179,102,240,0.2)]'
                  : 'border-line/40 bg-surface text-muted hover:border-accent hover:text-ink'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div
        className="mt-3 flex flex-wrap items-center gap-2"
        aria-label="Zal filtri"
      >
        <span className="text-muted mr-1 flex items-center gap-1.5 text-[11px] font-semibold">
          <Buildings size={16} weight="duotone" />
          Zal:
        </span>
        {(['Hamısı', ...standHalls] as StandHall[]).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={hall === item}
            onClick={() => startTransition(() => setHall(item))}
            className={`min-h-9 rounded-lg border px-3 text-[11px] font-semibold transition-colors ${
              hall === item
                ? 'border-brand bg-brand text-white'
                : 'border-line/40 bg-surface text-muted hover:border-accent hover:text-ink'
            }`}
          >
            {item === 'Hamısı' ? item : item.split(' (')[0]}
          </button>
        ))}
      </div>

      <div className="text-muted mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>{filteredStands.length} stend tapıldı</span>
        {compact ? (
          <span className="text-brand portal-accent-text flex items-center gap-1.5 font-semibold">
            <MapPin size={15} weight="fill" />
            Zal A və Zal B hazırda açıqdır
          </span>
        ) : null}
      </div>

      {standsLoading ? (
        <div className="border-line/40 bg-surface/72 mt-4 rounded-3xl border px-5 py-12 text-center">
          <p className="text-muted animate-pulse text-sm">
            Stendlər yüklənir...
          </p>
        </div>
      ) : standsError ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-500/25 bg-red-500/8 px-5 py-4 text-sm font-medium text-red-600 dark:text-red-300"
        >
          {standsError}
        </div>
      ) : eventStands.length === 0 ? (
        <div className="border-line/40 bg-surface/72 mt-4 rounded-2xl border px-5 py-12 text-center">
          <Storefront className="text-accent mx-auto" size={30} />
          <p className="text-muted mt-3 text-sm">
            Bu tədbir üçün stend tapılmadı.
          </p>
        </div>
      ) : filteredStands.length === 0 ? (
        <StandEmptyState
          onReset={() => {
            setQuery('')
            setCategory('Hamısı')
            setHall('Hamısı')
          }}
        />
      ) : view === 'grid' ? (
        <div
          className={`mt-4 grid gap-4 ${compact ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2'}`}
        >
          {filteredStands.map((stand) => (
            <StandCard
              key={stand.id}
              stand={stand}
              onOpen={() => openStand(stand)}
              compact={compact}
              showContactAction={role === 'participant'}
              isOwnStand={isStandOwnedBy(stand, currentUserId)}
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {visibleCategories.map((group) => {
            const categoryOpen = openCategories.has(group.name)
            return (
              <section
                key={group.name}
                className="border-line/40 bg-surface/76 overflow-hidden rounded-2xl border shadow-[0_16px_44px_rgba(122,58,208,0.06)]"
              >
                <button
                  type="button"
                  aria-expanded={categoryOpen}
                  onClick={() => toggleCategory(group.name)}
                  className="hover:bg-accent/5 flex min-h-15 w-full items-center gap-3 px-4 text-left transition-colors sm:px-5"
                >
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${categoryStyles[group.name]}`}
                  >
                    {group.name}
                  </span>
                  <span className="text-muted ml-auto text-xs">
                    {group.stands.length} stend
                  </span>
                  <CaretDown
                    className={`text-accent transition-transform ${categoryOpen ? 'rotate-180' : ''}`}
                    size={18}
                    weight="bold"
                  />
                </button>

                {categoryOpen ? (
                  <div className="border-line/30 space-y-2 border-t p-2 sm:p-3">
                    {standHalls.map((hall) => {
                      const hallStands = group.stands.filter(
                        (stand) => stand.hall === hall,
                      )
                      if (hallStands.length === 0) return null
                      const hallKey = `${group.name}:${hall}`
                      const hallOpen = visibleOpenHalls.has(hallKey)
                      return (
                        <section
                          key={hall}
                          className="border-line/35 bg-canvas/48 rounded-xl border"
                        >
                          <button
                            type="button"
                            aria-expanded={hallOpen}
                            onClick={() => toggleHall(group.name, hall)}
                            className="hover:bg-accent/5 flex min-h-13 w-full items-center gap-2 px-3 text-left transition-colors sm:px-4"
                          >
                            <Buildings
                              className="text-accent"
                              size={18}
                              weight="duotone"
                            />
                            <span className="text-ink text-xs font-semibold sm:text-sm">
                              {hall}
                            </span>
                            <span className="text-muted ml-auto text-[11px]">
                              {hallStands.length}
                            </span>
                            <CaretDown
                              className={`text-muted transition-transform ${hallOpen ? 'rotate-180' : ''}`}
                              size={16}
                            />
                          </button>
                          {hallOpen ? (
                            <div className="border-line/25 grid gap-3 border-t p-3 md:grid-cols-2">
                              {hallStands.map((stand) => (
                                <StandCard
                                  key={stand.id}
                                  stand={stand}
                                  onOpen={() => openStand(stand)}
                                  compact
                                  showContactAction={role === 'participant'}
                                  isOwnStand={isStandOwnedBy(
                                    stand,
                                    currentUserId,
                                  )}
                                />
                              ))}
                            </div>
                          ) : null}
                        </section>
                      )
                    })}
                  </div>
                ) : null}
              </section>
            )
          })}
        </div>
      )}

      <StandDialog
        key={selectedStand?.id ?? 'closed-stand'}
        stand={selectedStand}
        submittedMeeting={submittedMeeting}
        canRequestMeeting={
          (role === 'participant' || allowGuestNetworking) &&
          !isStandOwnedBy(selectedStand, currentUserId)
        }
        isOwnStand={isStandOwnedBy(selectedStand, currentUserId)}
        onMeetingRequest={(selection) => {
          const canSendMeeting =
            role === 'participant' || (role === 'guest' && allowGuestNetworking)
          if (
            !selectedStand ||
            !canSendMeeting ||
            isStandOwnedBy(selectedStand, currentUserId)
          )
            return
          sendStandMeetingRequest({
            company: selectedStand.company,
            standId: selectedStand.standId,
            hall: selectedStand.hall,
            proposedTime: selection.proposedTime,
            location: selection.location,
          })
          setSubmittedMeeting(selection)
        }}
        onOpenChange={(open) => {
          if (!open) setSelectedStand(null)
        }}
      />
    </section>
  )
}

type ViewIcon = typeof GridFour

function ViewButton({
  active,
  label,
  icon: Icon,
  onClick,
}: {
  active: boolean
  label: string
  icon: ViewIcon
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${active ? 'bg-brand text-white' : 'text-muted hover:text-ink'}`}
    >
      <Icon size={16} weight={active ? 'fill' : 'regular'} />
      {label}
    </button>
  )
}

function StandCard({
  stand,
  onOpen,
  compact,
  showContactAction,
  isOwnStand,
}: {
  stand: StandRecord
  onOpen: () => void
  compact: boolean
  showContactAction: boolean
  isOwnStand: boolean
}) {
  return (
    <article className="stand-card border-line/35 bg-surface flex min-w-0 flex-col rounded-2xl border p-4 shadow-[0_14px_38px_rgba(122,58,208,0.06)] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="from-deep to-accent grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-sm font-bold text-white shadow-[0_10px_24px_rgba(122,58,208,0.18)]">
          {stand.initials}
        </span>
        <div className="min-w-0 flex-1">
          <span className="bg-accent inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold text-white">
            Stend #{stand.id}
          </span>
          <h3 className="text-ink mt-2 text-base font-semibold tracking-[-0.02em]">
            {stand.company}
          </h3>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-lg border px-2.5 py-1 text-[10px] font-semibold ${categoryStyles[stand.category]}`}
        >
          {stand.category}
        </span>
        <span className="border-line/35 bg-canvas/70 text-muted inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-semibold">
          <MapPin size={12} weight="fill" />
          {stand.hall.split(' (')[0]}
        </span>
      </div>

      <p
        className={`text-muted mt-3 text-xs leading-5 ${compact ? 'line-clamp-2' : ''}`}
      >
        {stand.description}
      </p>
      <p className="text-muted mt-3 flex items-start gap-2 text-[11px] leading-5">
        <Package
          className="text-accent mt-0.5 shrink-0"
          size={15}
          weight="duotone"
        />
        {stand.products.join(', ')}
      </p>

      {isOwnStand ? (
        <div className="border-cyan/50 bg-cyan/12 text-deep dark:text-cyan mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold">
          <Storefront size={17} weight="fill" />
          Sənin stendin
        </div>
      ) : showContactAction ? (
        <button
          type="button"
          onClick={onOpen}
          className="border-brand/25 text-brand portal-accent-text hover:border-accent hover:bg-accent mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-[background-color,border-color,color,box-shadow,transform] hover:-translate-y-0.5 hover:text-white hover:shadow-[0_10px_24px_rgba(5,159,210,0.24)] active:translate-y-0"
        >
          <UserCircle size={17} weight="fill" />
          Stend Məlumatı / Əlaqə
        </button>
      ) : null}
    </article>
  )
}

function StandEmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="border-line/40 bg-surface/72 mt-4 rounded-2xl border px-5 py-12 text-center">
      <MagnifyingGlass className="text-accent mx-auto" size={30} />
      <h3 className="text-ink mt-3 text-base font-semibold">
        Uyğun stend tapılmadı
      </h3>
      <p className="text-muted mt-1 text-sm">
        Stend nömrəsini yoxlayın və ya kateqoriya filtrini dəyişin.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="bg-brand mt-4 min-h-10 rounded-xl px-4 text-xs font-semibold text-white active:translate-y-px"
      >
        Filtrləri təmizlə
      </button>
    </div>
  )
}

function StandDialog({
  stand,
  submittedMeeting,
  canRequestMeeting,
  isOwnStand,
  onMeetingRequest,
  onOpenChange,
}: {
  stand: StandRecord | null
  submittedMeeting: MeetingRequestSelection | null
  canRequestMeeting: boolean
  isOwnStand: boolean
  onMeetingRequest: (selection: MeetingRequestSelection) => void
  onOpenChange: (open: boolean) => void
}) {
  const [proposedTime, setProposedTime] = useState('14:30')
  const [location, setLocation] =
    useState<MeetingLocationPreference>('their-stand')
  const base = useBasePath()

  function handleMeetingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canRequestMeeting) return
    onMeetingRequest({ proposedTime, location })
  }

  return (
    <Dialog.Root open={Boolean(stand)} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="stand-dialog-overlay fixed inset-0 z-40 bg-[#041780]/62 backdrop-blur-sm" />
        <Dialog.Content className="stand-dialog-content border-line/45 bg-surface fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border p-5 shadow-[0_30px_100px_rgba(122,58,208,0.34)] sm:p-7">
          {stand ? (
            <>
              <div className="flex items-start gap-4 pr-9">
                <span className="from-deep to-accent grid size-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-base font-bold text-white">
                  {stand.initials}
                </span>
                <div>
                  <span className="bg-accent inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold text-white">
                    Stend #{stand.id}
                  </span>
                  <Dialog.Title className="text-ink mt-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">
                    {stand.company}
                  </Dialog.Title>
                  <Dialog.Description className="text-muted mt-2 text-sm leading-6">
                    {stand.description}
                  </Dialog.Description>
                </div>
              </div>

              <Dialog.Close
                className="border-line/40 text-muted hover:text-ink absolute top-4 right-4 grid size-9 place-items-center rounded-lg border"
                aria-label="Pəncərəni bağla"
              >
                <X size={17} weight="bold" />
              </Dialog.Close>

              <div className="border-line/35 bg-canvas/60 mt-5 grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
                <DetailLine
                  icon={MapPin}
                  label="Yerləşmə"
                  value={`${stand.hall}, #${stand.id}`}
                />
                <DetailLine
                  icon={Package}
                  label="Məhsullar"
                  value={stand.products.join(', ')}
                />
                <DetailLine
                  icon={UserCircle}
                  label="Nümayəndə"
                  value={`${stand.representative.name}, ${stand.representative.role}`}
                />
                <DetailLine
                  icon={Phone}
                  label="Telefon"
                  value={stand.representative.phone}
                  href={`tel:${stand.representative.phone.replace(/\s/g, '')}`}
                />
                <DetailLine
                  icon={EnvelopeSimple}
                  label="E-poçt"
                  value={stand.representative.email}
                  href={`mailto:${stand.representative.email}`}
                />
                <DetailLine
                  icon={Globe}
                  label="Vebsayt"
                  value="Sayta keç"
                  href={stand.website}
                  external
                />
              </div>

              <div className="mt-5">
                {isOwnStand ? (
                  <div className="border-cyan/50 bg-cyan/12 rounded-2xl border p-4">
                    <div className="flex items-center gap-3">
                      <span className="bg-deep text-cyan grid size-10 shrink-0 place-items-center rounded-xl">
                        <Storefront size={19} weight="fill" />
                      </span>
                      <h3 className="text-ink text-sm font-bold">
                        Sənin stendin
                      </h3>
                    </div>
                  </div>
                ) : !canRequestMeeting ? (
                  <div className="border-cyan/50 bg-cyan/12 rounded-2xl border p-4">
                    <div className="flex items-start gap-3">
                      <span className="bg-deep text-cyan grid size-10 shrink-0 place-items-center rounded-xl">
                        <LockKey size={19} weight="fill" />
                      </span>
                      <div>
                        <h3 className="text-ink text-sm font-bold">
                          Qonaq networking icazəsi bağlıdır
                        </h3>
                        <p className="text-muted mt-1 text-xs leading-5">
                          Admin qonaqlar üçün networking icazəsi verdikdə burada
                          saat və görüş yeri seçimi avtomatik aktivləşəcək.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : submittedMeeting ? (
                  <div
                    className="border-cyan/60 bg-cyan/16 text-deep dark:text-cyan rounded-xl border px-4 py-3"
                    role="status"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <CheckCircle size={19} weight="fill" />
                      Görüş sorğusu nümayəndəyə göndərildi
                    </div>
                    <p className="mt-1 pl-7 text-xs leading-5">
                      {submittedMeeting.proposedTime},{' '}
                      {meetingLocationLabels[submittedMeeting.location]}
                    </p>
                    <Link
                      to={`${base}/notifications`}
                      className="border-deep/20 mt-3 ml-7 inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-[11px] font-bold"
                    >
                      Bildirişlərə bax
                      <ArrowRight size={15} weight="bold" />
                    </Link>
                  </div>
                ) : (
                  <form
                    onSubmit={handleMeetingSubmit}
                    className="border-line/35 bg-canvas/55 rounded-2xl border p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="bg-accent/12 text-brand portal-accent-text grid size-10 shrink-0 place-items-center rounded-xl">
                        <CalendarCheck size={21} weight="duotone" />
                      </span>
                      <div>
                        <h3 className="text-ink text-sm font-bold">
                          1-on-1 görüş təklif et
                        </h3>
                        <p className="text-muted mt-1 text-xs leading-5">
                          Uyğun saatı və görüş yerini seçin.
                        </p>
                      </div>
                    </div>

                    <label className="mt-4 block">
                      <span className="text-ink mb-2 flex items-center gap-2 text-xs font-semibold">
                        <Clock
                          className="text-accent"
                          size={16}
                          weight="fill"
                        />
                        Saat seçimi
                      </span>
                      <select
                        value={proposedTime}
                        onChange={(event) =>
                          setProposedTime(event.target.value)
                        }
                        className="portal-input cursor-pointer"
                      >
                        {meetingTimes.map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>
                    </label>

                    <fieldset className="mt-4">
                      <legend className="text-ink mb-2 text-xs font-semibold">
                        Görüş yeri
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {(['my-stand', 'their-stand'] as const).map(
                          (option) => {
                            const selected = location === option
                            return (
                              <label
                                key={option}
                                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                                  selected
                                    ? 'border-accent bg-accent/10 text-brand portal-accent-text'
                                    : 'border-line/40 bg-surface text-muted hover:border-accent hover:text-ink'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="meeting-location"
                                  value={option}
                                  checked={selected}
                                  onChange={() => setLocation(option)}
                                  className="size-4 accent-[#059FD2]"
                                />
                                {meetingLocationLabels[option]}
                              </label>
                            )
                          },
                        )}
                      </div>
                    </fieldset>

                    <button
                      type="submit"
                      className="from-deep to-accent mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-4 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <PaperPlaneTilt size={19} weight="fill" />
                      Görüş sorğusu göndər
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type DetailIcon = typeof MapPin

function DetailLine({
  icon: Icon,
  label,
  value,
  href,
  external = false,
}: {
  icon: DetailIcon
  label: string
  value: string
  href?: string
  external?: boolean
}) {
  const content = (
    <>
      <Icon
        className="text-accent mt-0.5 shrink-0"
        size={17}
        weight="duotone"
      />
      <span className="min-w-0">
        <span className="text-muted block text-[10px] font-medium">
          {label}
        </span>
        <span className="text-ink mt-0.5 block text-xs font-semibold break-words">
          {value}
        </span>
      </span>
    </>
  )

  return href ? (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      className="hover:bg-accent/[0.07] flex gap-2 rounded-lg p-1 transition-colors"
    >
      {content}
    </a>
  ) : (
    <div className="flex gap-2 p-1">{content}</div>
  )
}
