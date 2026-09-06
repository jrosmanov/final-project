import {
  Buildings,
  CheckCircle,
  GridFour,
  MapPin,
  NotePencil,
  PaperPlaneTilt,
  Plus,
  Storefront,
  UserMinus,
  UserPlus,
  UsersThree,
  XCircle,
} from '@phosphor-icons/react'
import { useMemo, useReducer, useState, type FormEvent } from 'react'
import { CompanyModal } from '@/components/company/CompanyModal'
import type {
  CompanyApplication,
  CompanyStand,
  CompanyStandStatus,
  EventCategory,
  ExhibitionHall,
  ExhibitionHallInput,
} from '@/context/CompanyPortalContext'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useApiResource } from '@/hooks/useApiResource'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'

const zones: EventCategory[] = [
  'Texnologiya',
  'Kənd Təsərrüfatı',
  'Reklam',
  'Maliyyə & B2B',
]

const inputClass =
  'border-line/45 bg-canvas/45 text-ink placeholder:text-muted/55 focus:border-accent focus:ring-accent/15 min-h-11 w-full rounded-xl border px-3.5 text-xs outline-none transition focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60'

const emptyApplications: CompanyApplication[] = []

type StandAssignmentMap = Record<string, string | null>

interface StoredStandMapDraft {
  assignments: { standId: string; participantId: string | null }[]
  updatedAt: string
}

function standMapDraftKey(eventId: string) {
  return `stand-map-draft-${eventId}`
}

function assignmentsFromStands(stands: CompanyStand[]): StandAssignmentMap {
  return Object.fromEntries(
    stands.map((stand) => [stand.id, stand.participantId]),
  )
}

function readStandMapDraft(
  eventId: string,
  serverAssignments: StandAssignmentMap,
): StandAssignmentMap {
  if (!eventId || typeof window === 'undefined') return serverAssignments

  try {
    const value = JSON.parse(
      window.localStorage.getItem(standMapDraftKey(eventId)) ?? 'null',
    ) as Partial<StoredStandMapDraft> | null
    if (!Array.isArray(value?.assignments)) return serverAssignments

    const restored = { ...serverAssignments }
    for (const assignment of value.assignments) {
      if (
        assignment &&
        typeof assignment.standId === 'string' &&
        Object.hasOwn(restored, assignment.standId) &&
        (typeof assignment.participantId === 'string' ||
          assignment.participantId === null)
      ) {
        restored[assignment.standId] = assignment.participantId
      }
    }
    return restored
  } catch {
    return serverAssignments
  }
}

function writeStandMapDraft(eventId: string, assignments: StandAssignmentMap) {
  if (!eventId || typeof window === 'undefined') return
  const draft: StoredStandMapDraft = {
    assignments: Object.entries(assignments).map(
      ([standId, participantId]) => ({ standId, participantId }),
    ),
    updatedAt: new Date().toISOString(),
  }
  window.localStorage.setItem(standMapDraftKey(eventId), JSON.stringify(draft))
}

function assignmentsEqual(left: StandAssignmentMap, right: StandAssignmentMap) {
  const standIds = new Set([...Object.keys(left), ...Object.keys(right)])
  return [...standIds].every(
    (standId) => (left[standId] ?? null) === (right[standId] ?? null),
  )
}

function keepEligibleAssignments(
  assignments: StandAssignmentMap,
  eligibleParticipantIds: Set<string>,
) {
  return Object.fromEntries(
    Object.entries(assignments).map(([standId, participantId]) => [
      standId,
      participantId && eligibleParticipantIds.has(participantId)
        ? participantId
        : null,
    ]),
  )
}

const statusStyles: Record<
  CompanyStandStatus,
  { label: string; className: string }
> = {
  empty: {
    label: 'Boş Stend',
    className: 'border-line/45 bg-canvas/65 text-muted',
  },
  assigned: {
    label: 'Təyin Olunub',
    className: 'border-accent/30 bg-accent/10 text-accent',
  },
  published: {
    label: 'Təsdiqlənib',
    className: 'border-[#26a269]/30 bg-[#26a269]/10 text-[#178050]',
  },
}

interface ConfigDraft {
  hallName: string
  zone: EventCategory
  location: string
  standHallId: string
  standNumber: string
}

type ConfigAction =
  | { type: 'hall'; hall?: ExhibitionHall; eventHallId: string }
  | { type: 'stand'; hallId: string }
  | { type: 'field'; field: keyof ConfigDraft; value: string }

const initialConfig: ConfigDraft = {
  hallName: '',
  zone: 'Texnologiya',
  location: '',
  standHallId: '',
  standNumber: '',
}

function configReducer(state: ConfigDraft, action: ConfigAction): ConfigDraft {
  switch (action.type) {
    case 'hall':
      return action.hall
        ? {
            ...state,
            hallName: action.hall.name,
            zone: action.hall.zone,
            location: action.hall.location,
          }
        : {
            ...state,
            hallName: '',
            zone: 'Texnologiya',
            location: '',
            standHallId: action.eventHallId,
          }
    case 'stand':
      return { ...state, standHallId: action.hallId, standNumber: '' }
    case 'field':
      return { ...state, [action.field]: action.value }
  }
}

function StandStatusBadge({ status }: { status: CompanyStandStatus }) {
  const config = statusStyles[status]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1.5 text-[8px] font-bold ${config.className}`}
    >
      {config.label}
    </span>
  )
}

function ParticipantSummary({
  participant,
}: {
  participant?: CompanyApplication
}) {
  if (!participant) {
    return (
      <div className="border-line/30 bg-canvas/40 flex min-h-20 items-center gap-3 rounded-2xl border border-dashed px-4">
        <span className="bg-line/25 text-muted grid size-10 place-items-center rounded-xl">
          <UserPlus size={18} />
        </span>
        <div>
          <p className="text-ink text-[10px] font-semibold">
            İştirakçı seçilməyib
          </p>
          <p className="text-muted mt-1 text-[9px]">Stend təyinata hazırdır</p>
        </div>
      </div>
    )
  }

  return (
    <div className="border-accent/20 bg-accent/6 flex min-h-20 items-center gap-3 rounded-2xl border px-4">
      <span className="from-deep to-accent grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-[9px] font-bold text-white">
        {participant.initials}
      </span>
      <div className="min-w-0">
        <p className="text-ink truncate text-[10px] font-bold">
          {participant.company}
        </p>
        <p className="text-muted mt-1 truncate text-[9px]">
          {participant.name} • {participant.role}
        </p>
      </div>
    </div>
  )
}

export function CompanyStands() {
  const {
    events,
    exhibitionHalls,
    companyStands,
    addExhibitionHall,
    updateExhibitionHall,
    addCompanyStand,
    publishStandLayout,
    loadApprovedParticipants,
  } = useCompanyPortal()
  const initialEventId =
    events.find((event) => event.status === 'live')?.id ?? events[0]?.id ?? ''
  const [requestedEventId, setSelectedEventId] = useState(initialEventId)
  const selectedEventId = events.some((event) => event.id === requestedEventId)
    ? requestedEventId
    : initialEventId
  const [selectedHallId, setSelectedHallId] = useState('all')
  const [hallModalOpen, setHallModalOpen] = useState(false)
  const [standModalOpen, setStandModalOpen] = useState(false)
  const [editingHall, setEditingHall] = useState<ExhibitionHall | null>(null)
  const [assignmentStand, setAssignmentStand] = useState<CompanyStand | null>(
    null,
  )
  const [selectedParticipantId, setSelectedParticipantId] = useState('')
  const [assignmentError, setAssignmentError] = useState('')
  const [formError, setFormError] = useState('')
  const [publishError, setPublishError] = useState('')
  const [toast, setToast] = useState('')
  const [draftAssignmentsByEvent, setDraftAssignmentsByEvent] = useState<
    Record<string, StandAssignmentMap>
  >({})
  const [lastSavedAssignmentsByEvent, setLastSavedAssignmentsByEvent] =
    useState<Record<string, StandAssignmentMap>>({})
  const [isPublishing, setIsPublishing] = useState(false)
  const [config, dispatchConfig] = useReducer(configReducer, initialConfig)
  useDocumentTitle('Stendlər | Şirkət paneli')

  const selectedEvent = events.find((event) => event.id === selectedEventId)
  const {
    data: loadedParticipants,
    loading: participantsLoading,
    error: participantsError,
    reload: reloadParticipants,
  } = useApiResource(
    (signal) => loadApprovedParticipants(selectedEventId, signal),
    [selectedEventId],
    { enabled: Boolean(selectedEventId) },
  )
  const approvedParticipants = loadedParticipants ?? emptyApplications
  const eventHalls = exhibitionHalls.filter(
    (hall) => hall.eventId === selectedEventId,
  )
  const serverEventStands = useMemo(
    () => companyStands.filter((stand) => stand.eventId === selectedEventId),
    [companyStands, selectedEventId],
  )
  const serverAssignments = useMemo(
    () => assignmentsFromStands(serverEventStands),
    [serverEventStands],
  )
  const restoredAssignments = useMemo(
    () => readStandMapDraft(selectedEventId, serverAssignments),
    [selectedEventId, serverAssignments],
  )
  const rawDraftAssignments =
    draftAssignmentsByEvent[selectedEventId] ?? restoredAssignments
  const eligibleParticipantIds = new Set(
    approvedParticipants.map((participant) => participant.userId),
  )
  const draftAssignments = loadedParticipants
    ? keepEligibleAssignments(rawDraftAssignments, eligibleParticipantIds)
    : rawDraftAssignments
  const lastSavedAssignments =
    lastSavedAssignmentsByEvent[selectedEventId] ??
    (loadedParticipants
      ? keepEligibleAssignments(serverAssignments, eligibleParticipantIds)
      : serverAssignments)
  const isDirty = !assignmentsEqual(draftAssignments, lastSavedAssignments)
  const eventStands = serverEventStands.map((stand) => {
    const participantId = draftAssignments[stand.id] ?? null
    const matchesServer = participantId === stand.participantId
    return {
      ...stand,
      participantId,
      status: participantId
        ? matchesServer && stand.status === 'published'
          ? ('published' as const)
          : ('assigned' as const)
        : ('empty' as const),
    }
  })
  const visibleStands = eventStands.filter(
    (stand) => selectedHallId === 'all' || stand.hallId === selectedHallId,
  )
  const assignedCount = eventStands.filter(
    (stand) => stand.participantId,
  ).length
  const assignmentProgress = eventStands.length
    ? Math.round((assignedCount / eventStands.length) * 100)
    : 0

  const hallById = useMemo(
    () => new Map(exhibitionHalls.map((hall) => [hall.id, hall])),
    [exhibitionHalls],
  )
  const participantById = useMemo(
    () =>
      new Map(
        approvedParticipants.map((participant) => [
          participant.userId,
          participant,
        ]),
      ),
    [approvedParticipants],
  )
  const assignedStandByParticipant = new Map(
    eventStands.flatMap((stand) =>
      stand.participantId ? [[stand.participantId, stand.number]] : [],
    ),
  )

  function updateAssignmentDraft(nextAssignments: StandAssignmentMap) {
    setDraftAssignmentsByEvent((current) => ({
      ...current,
      [selectedEventId]: nextAssignments,
    }))
    setPublishError('')

    if (assignmentsEqual(nextAssignments, lastSavedAssignments)) {
      window.localStorage.removeItem(standMapDraftKey(selectedEventId))
    } else {
      writeStandMapDraft(selectedEventId, nextAssignments)
    }
  }

  function openNewHall() {
    setEditingHall(null)
    setFormError('')
    dispatchConfig({
      type: 'hall',
      eventHallId: eventHalls[0]?.id ?? '',
    })
    setHallModalOpen(true)
  }

  function openHallEditor(hall: ExhibitionHall) {
    setEditingHall(hall)
    setFormError('')
    dispatchConfig({ type: 'hall', hall, eventHallId: hall.id })
    setHallModalOpen(true)
  }

  function openNewStand() {
    setFormError('')
    dispatchConfig({
      type: 'stand',
      hallId:
        selectedHallId === 'all' ? (eventHalls[0]?.id ?? '') : selectedHallId,
    })
    setStandModalOpen(true)
  }

  async function saveHall(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const hall: ExhibitionHallInput = {
      eventId: selectedEventId,
      name: config.hallName.trim(),
      zone: config.zone,
      location: config.location.trim(),
    }
    if (editingHall) await updateExhibitionHall(editingHall.id, hall)
    else await addExhibitionHall(hall)
    setHallModalOpen(false)
    setToast(
      editingHall
        ? `${hall.name} məlumatları yeniləndi.`
        : `${hall.name} yaradıldı.`,
    )
  }

  async function saveStand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const standNumber = config.standNumber.trim().replace(/^#/, '')
    const duplicate = companyStands.some(
      (stand) =>
        stand.eventId === selectedEventId &&
        stand.number.toLocaleUpperCase() === standNumber.toLocaleUpperCase(),
    )
    if (duplicate) {
      setFormError('Bu tədbir üçün həmin stend nömrəsi artıq mövcuddur.')
      return
    }
    await addCompanyStand({
      eventId: selectedEventId,
      hallId: config.standHallId,
      number: standNumber,
    })
    setStandModalOpen(false)
    setToast(`Stend #${standNumber} yaradıldı.`)
  }

  function openAssignment(stand: CompanyStand) {
    setAssignmentError('')
    setAssignmentStand(stand)
    setSelectedParticipantId(draftAssignments[stand.id] ?? '')
    reloadParticipants()
  }

  function saveAssignment() {
    if (!assignmentStand || !selectedParticipantId) return
    setAssignmentError('')
    const nextAssignments = { ...draftAssignments }
    for (const standId of Object.keys(nextAssignments)) {
      if (nextAssignments[standId] === selectedParticipantId) {
        nextAssignments[standId] = null
      }
    }
    nextAssignments[assignmentStand.id] = selectedParticipantId
    updateAssignmentDraft(nextAssignments)

    const participant = participantById.get(selectedParticipantId)
    setAssignmentStand(null)
    setToast(
      `${participant?.company ?? 'İştirakçı'} stend #${assignmentStand.number} üçün qaralamada təyin edildi.`,
    )
  }

  function unassignStand(stand: CompanyStand) {
    updateAssignmentDraft({ ...draftAssignments, [stand.id]: null })
    setToast(`Stend #${stand.number} qaralamada boşaldıldı.`)
  }

  async function publishAssignments() {
    if (!selectedEventId || !isDirty || isPublishing) return

    const savedSnapshot = Object.fromEntries(
      serverEventStands.map((stand) => [
        stand.id,
        draftAssignments[stand.id] ?? null,
      ]),
    )
    const assignments = Object.entries(savedSnapshot).map(
      ([standId, participantId]) => ({ standId, participantId }),
    )

    setIsPublishing(true)
    setPublishError('')
    try {
      const dispatchedCount = await publishStandLayout(
        selectedEventId,
        assignments,
      )
      setLastSavedAssignmentsByEvent((current) => ({
        ...current,
        [selectedEventId]: savedSnapshot,
      }))
      setDraftAssignmentsByEvent((current) => {
        const latest = current[selectedEventId] ?? savedSnapshot
        if (assignmentsEqual(latest, savedSnapshot)) {
          window.localStorage.removeItem(standMapDraftKey(selectedEventId))
        } else {
          writeStandMapDraft(selectedEventId, latest)
        }
        return current
      })
      setToast(
        `${dispatchedCount} stend yadda saxlanıldı və iştirakçı kabinetlərinə göndərildi.`,
      )
    } catch (caught) {
      setPublishError(
        caught instanceof ApiError
          ? caught.message
          : 'Stend xəritəsini yadda saxlamaq mümkün olmadı. Yenidən cəhd edin.',
      )
    } finally {
      setIsPublishing(false)
    }
  }

  return (
    <section className="min-w-0">
      {toast ? (
        <div
          className="fixed top-24 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-2xl border border-[#26a269]/25 bg-[#effbf5] px-4 py-3 text-[#12643e] shadow-[0_18px_55px_rgba(4,23,128,0.2)] sm:right-6"
          role="status"
        >
          <CheckCircle className="mt-0.5 shrink-0" size={18} weight="fill" />
          <p className="text-xs leading-5 font-semibold">{toast}</p>
          <button
            type="button"
            onClick={() => setToast('')}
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
            Sərgi xəritəsi
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Stendlər idarəetməsi
          </h2>
          <p className="text-muted mt-2 max-w-[72ch] text-sm leading-6">
            Zalları strukturlaşdırın, təsdiqlənmiş iştirakçıları stendlərə
            yerləşdirin və yekun xəritəni kabinetlərə göndərin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNewHall}
            disabled={!selectedEventId}
            className="border-line/45 bg-surface text-ink hover:border-accent flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} weight="bold" /> Zal yarat
          </button>
          <button
            type="button"
            onClick={openNewStand}
            disabled={eventHalls.length === 0}
            className="bg-deep hover:bg-brand flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Storefront size={17} weight="fill" /> Stend əlavə et
          </button>
        </div>
      </div>

      <div className="border-accent/25 from-deep to-brand relative mt-6 overflow-hidden rounded-3xl border bg-gradient-to-r p-5 text-white sm:p-6">
        <div className="bg-cyan/12 pointer-events-none absolute -top-28 -right-16 size-64 rounded-full" />
        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,380px)] lg:items-end">
          <div>
            <p className="text-cyan text-[9px] font-bold tracking-[0.15em] uppercase">
              Tədbir xəritəsi
            </p>
            <h3 className="mt-2 text-xl font-bold tracking-[-0.035em] sm:text-2xl">
              {selectedEvent?.title ?? 'Tədbir seçin'}
            </h3>
            <div className="mt-5 flex flex-wrap gap-5">
              <div>
                <p className="text-2xl font-bold">{eventHalls.length}</p>
                <p className="text-[9px] text-white/55">Zal / zona</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{eventStands.length}</p>
                <p className="text-[9px] text-white/55">Ümumi stend</p>
              </div>
              <div>
                <p className="text-cyan text-2xl font-bold">
                  {assignedCount}/{eventStands.length}
                </p>
                <p className="text-[9px] text-white/55">Təyin edilib</p>
              </div>
            </div>
          </div>
          <label>
            <span className="mb-2 block text-[9px] font-bold tracking-[0.12em] text-white/65 uppercase">
              Tədbir / Yarış
            </span>
            <select
              value={selectedEventId}
              onChange={(event) => {
                setSelectedEventId(event.target.value)
                setSelectedHallId('all')
                setPublishError('')
              }}
              className="min-h-12 w-full cursor-pointer rounded-xl border border-white/18 bg-white/12 px-3.5 text-xs font-semibold text-white backdrop-blur-md outline-none focus:border-[#52d2e3]"
            >
              {events.map((event) => (
                <option
                  className="text-[#041780]"
                  key={event.id}
                  value={event.id}
                >
                  {event.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="border-line/35 bg-surface mt-5 rounded-3xl border p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <p className="text-ink text-sm font-bold">
                {assignedCount}/{eventStands.length} Stend İştirakçıya Təyin
                Edildi
              </p>
              <span className="text-accent text-xs font-bold">
                {assignmentProgress}%
              </span>
            </div>
            <div className="bg-line/25 mt-3 h-2 overflow-hidden rounded-full">
              <div
                className="from-accent to-cyan h-full rounded-full bg-gradient-to-r transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${assignmentProgress}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={publishAssignments}
            disabled={!isDirty || isPublishing || !selectedEventId}
            className="from-deep to-accent flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-xs font-bold text-white shadow-[0_12px_30px_rgba(0,56,161,0.22)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <PaperPlaneTilt size={18} weight="fill" />
            {isPublishing
              ? 'Yadda saxlanılır...'
              : isDirty
                ? 'Dəyişiklikləri serverə göndər'
                : 'Dəyişiklik yoxdur'}
          </button>
        </div>
        {publishError ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-500/25 bg-red-500/8 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-300"
          >
            {publishError}
          </p>
        ) : null}
      </div>

      <div className="mt-8 flex items-end justify-between gap-3">
        <div>
          <p className="text-muted text-[9px] font-bold tracking-[0.14em] uppercase">
            Zal konfiqurasiyası
          </p>
          <h3 className="text-ink mt-1 text-xl font-bold tracking-[-0.035em]">
            Zallar və sərgi zonaları
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setSelectedHallId('all')}
          className={`cursor-pointer text-[10px] font-bold ${
            selectedHallId === 'all'
              ? 'text-accent'
              : 'text-muted hover:text-ink'
          }`}
        >
          Hamısını göstər
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {eventHalls.map((hall) => {
          const hallStandCount = eventStands.filter(
            (stand) => stand.hallId === hall.id,
          ).length
          return (
            <article
              key={hall.id}
              className={`border-line/35 bg-surface min-w-0 rounded-2xl border p-4 transition-[border-color,box-shadow] ${
                selectedHallId === hall.id
                  ? 'border-accent shadow-[0_14px_36px_rgba(5,159,210,0.12)]'
                  : 'hover:border-accent/45'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="bg-accent/10 text-accent grid size-11 shrink-0 place-items-center rounded-xl">
                  <Buildings size={22} weight="duotone" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-ink truncate text-sm font-bold">
                        {hall.name}
                      </h4>
                      <p className="text-accent mt-1 text-[9px] font-semibold">
                        {hall.zone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openHallEditor(hall)}
                      className="border-line/40 text-muted hover:border-accent hover:text-accent grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`${hall.name} məlumatlarını redaktə et`}
                    >
                      <NotePencil size={15} />
                    </button>
                  </div>
                  <p className="text-muted mt-3 flex items-start gap-1.5 text-[9px] leading-4">
                    <MapPin className="mt-0.5 shrink-0" size={12} />
                    {hall.location}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHallId(hall.id)}
                className="border-line/25 text-ink hover:bg-accent/7 mt-4 flex min-h-10 w-full cursor-pointer items-center justify-between rounded-xl border px-3 text-[10px] font-bold transition-colors"
              >
                <span>{hallStandCount} stend</span>
                <span className="text-accent">Xəritədə göstər →</span>
              </button>
            </article>
          )
        })}
      </div>

      {eventHalls.length === 0 ? (
        <div className="border-line/35 bg-surface mt-4 rounded-3xl border px-5 py-12 text-center">
          <Buildings className="text-accent/45 mx-auto" size={38} />
          <p className="text-ink mt-3 text-sm font-bold">
            Hələ zal yaradılmayıb
          </p>
          <button
            type="button"
            onClick={openNewHall}
            className="text-accent hover:text-brand mt-3 cursor-pointer text-[10px] font-bold"
          >
            İlk zalı yaradın
          </button>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-muted text-[9px] font-bold tracking-[0.14em] uppercase">
            Nömrələmə xəritəsi
          </p>
          <h3 className="text-ink mt-1 text-xl font-bold tracking-[-0.035em]">
            {selectedHallId === 'all'
              ? 'Bütün stendlər'
              : (hallById.get(selectedHallId)?.name ?? 'Stendlər')}
          </h3>
        </div>
        <p className="text-muted text-[10px]">
          {visibleStands.length} stend göstərilir
        </p>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {visibleStands.map((stand) => {
          const hall = hallById.get(stand.hallId)
          const participant = stand.participantId
            ? participantById.get(stand.participantId)
            : undefined
          return (
            <article
              key={stand.id}
              className="border-line/35 bg-surface relative min-w-0 overflow-hidden rounded-3xl border p-5"
            >
              <div
                className={`absolute inset-x-0 top-0 h-1 ${
                  stand.status === 'published'
                    ? 'bg-[#26a269]'
                    : stand.status === 'assigned'
                      ? 'bg-accent'
                      : 'bg-line/55'
                }`}
              />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-muted text-[8px] font-bold tracking-[0.13em] uppercase">
                    Stend nömrəsi
                  </p>
                  <h4 className="text-deep dark:text-cyan mt-1 text-2xl font-extrabold tracking-[-0.04em]">
                    #{stand.number}
                  </h4>
                </div>
                <StandStatusBadge status={stand.status} />
              </div>
              <div className="text-muted mt-3 flex min-w-0 items-center gap-2 text-[9px]">
                <Buildings size={13} />
                <span className="truncate">{hall?.name}</span>
                <span>•</span>
                <span className="truncate">{hall?.zone}</span>
              </div>
              <div className="mt-4">
                <ParticipantSummary participant={participant} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openAssignment(stand)}
                  className="bg-deep hover:bg-brand flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <UserPlus size={15} weight="bold" />
                  {participant ? 'Yenidən təyin et' : 'İştirakçı təyin et'}
                </button>
                {participant ? (
                  <button
                    type="button"
                    onClick={() => unassignStand(stand)}
                    className="border-line/40 text-muted grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border hover:border-[#e45050]/40 hover:text-[#d43d3d]"
                    aria-label={`Stend #${stand.number} təyinatını sil`}
                  >
                    <UserMinus size={16} />
                  </button>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>

      {visibleStands.length === 0 ? (
        <div className="border-line/35 bg-surface mt-4 rounded-3xl border px-5 py-12 text-center">
          <GridFour className="text-accent/45 mx-auto" size={38} />
          <p className="text-ink mt-3 text-sm font-bold">
            Bu hissədə stend yoxdur
          </p>
          {eventHalls.length ? (
            <button
              type="button"
              onClick={openNewStand}
              className="text-accent hover:text-brand mt-3 cursor-pointer text-[10px] font-bold"
            >
              Yeni stend əlavə edin
            </button>
          ) : null}
        </div>
      ) : null}

      <CompanyModal
        open={hallModalOpen}
        onOpenChange={setHallModalOpen}
        title={editingHall ? 'Zalı redaktə edin' : 'Yeni zal yaradın'}
        description="Zalın adını, sərgi kateqoriyasını və iştirakçıya göndəriləcək dəqiq yerləşmə məlumatını yazın."
      >
        <form onSubmit={saveHall} className="space-y-4">
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Zal adı
            </span>
            <input
              required
              value={config.hallName}
              onChange={(event) =>
                dispatchConfig({
                  type: 'field',
                  field: 'hallName',
                  value: event.target.value,
                })
              }
              placeholder="Məsələn, Zal A"
              className={inputClass}
            />
          </label>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Sərgi zonası
            </span>
            <select
              value={config.zone}
              onChange={(event) =>
                dispatchConfig({
                  type: 'field',
                  field: 'zone',
                  value: event.target.value,
                })
              }
              className={`${inputClass} cursor-pointer`}
            >
              {zones.map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Yer və istiqamət məlumatı
            </span>
            <textarea
              required
              rows={3}
              value={config.location}
              onChange={(event) =>
                dispatchConfig({
                  type: 'field',
                  field: 'location',
                  value: event.target.value,
                })
              }
              placeholder="1-ci mərtəbə, əsas girişin sağ tərəfi"
              className={`${inputClass} resize-none py-3`}
            />
          </label>
          <button
            type="submit"
            className="bg-deep hover:bg-brand min-h-11 w-full cursor-pointer rounded-xl px-5 text-xs font-bold text-white"
          >
            {editingHall ? 'Dəyişiklikləri saxla' : 'Zalı yarat'}
          </button>
        </form>
      </CompanyModal>

      <CompanyModal
        open={standModalOpen}
        onOpenChange={setStandModalOpen}
        title="Yeni stend əlavə edin"
        description="Stend nömrəsi seçilmiş tədbir daxilində unikal olmalıdır."
      >
        <form onSubmit={saveStand} className="space-y-4">
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Zal
            </span>
            <select
              required
              value={config.standHallId}
              onChange={(event) =>
                dispatchConfig({
                  type: 'field',
                  field: 'standHallId',
                  value: event.target.value,
                })
              }
              className={`${inputClass} cursor-pointer`}
            >
              {eventHalls.map((hall) => (
                <option key={hall.id} value={hall.id}>
                  {hall.name} — {hall.zone}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Stend identifikatoru
            </span>
            <input
              required
              value={config.standNumber}
              onChange={(event) => {
                setFormError('')
                dispatchConfig({
                  type: 'field',
                  field: 'standNumber',
                  value: event.target.value,
                })
              }}
              placeholder="A-104"
              className={inputClass}
            />
          </label>
          {formError ? (
            <p className="flex items-center gap-2 text-[10px] font-semibold text-[#c33b3b]">
              <XCircle size={15} weight="fill" /> {formError}
            </p>
          ) : null}
          <button
            type="submit"
            className="bg-deep hover:bg-brand min-h-11 w-full cursor-pointer rounded-xl px-5 text-xs font-bold text-white"
          >
            Stendi əlavə et
          </button>
        </form>
      </CompanyModal>

      <CompanyModal
        open={Boolean(assignmentStand)}
        onOpenChange={(open) => {
          if (!open) setAssignmentStand(null)
        }}
        title={`Stend #${assignmentStand?.number ?? ''} təyinatı`}
        description="Seçilən iştirakçı başqa stendə təyin olunubsa, sistem onu avtomatik olaraq bu stendə köçürəcək."
      >
        <div className="space-y-4">
          <label>
            <span className="text-ink mb-2 block text-[10px] font-semibold">
              Təsdiqlənmiş iştirakçı / şirkət
            </span>
            <select
              value={selectedParticipantId}
              onChange={(event) => setSelectedParticipantId(event.target.value)}
              className={`${inputClass} cursor-pointer`}
            >
              <option value="" disabled>
                İştirakçı seçin
              </option>
              {participantsLoading ? (
                <option disabled>İştirakçılar yüklənir...</option>
              ) : null}
              {approvedParticipants.map((participant) => {
                const currentStand = assignedStandByParticipant.get(
                  participant.userId,
                )
                return (
                  <option key={participant.id} value={participant.userId}>
                    {participant.company} — {participant.name}
                    {currentStand ? ` (Stend #${currentStand})` : ''}
                  </option>
                )
              })}
            </select>
          </label>
          {!participantsLoading && approvedParticipants.length === 0 ? (
            <div className="border-line/30 bg-canvas/45 rounded-2xl border p-4 text-center">
              <UsersThree className="text-muted mx-auto" size={26} />
              <p className="text-muted mt-2 text-[10px]">
                Bu tədbir üçün təsdiqlənmiş iştirakçı yoxdur.
              </p>
            </div>
          ) : null}
          {participantsError || assignmentError ? (
            <p className="rounded-xl border border-red-500/25 bg-red-500/8 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-300">
              {assignmentError || participantsError}
            </p>
          ) : null}
          <button
            type="button"
            onClick={saveAssignment}
            disabled={!selectedParticipantId}
            className="bg-deep hover:bg-brand min-h-11 w-full cursor-pointer rounded-xl px-5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            İştirakçını stendə təyin et
          </button>
        </div>
      </CompanyModal>
    </section>
  )
}
