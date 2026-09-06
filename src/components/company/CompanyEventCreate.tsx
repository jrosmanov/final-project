import {
  ArrowLeft,
  ArrowRight,
  CalendarDots,
  Check,
  Clock,
  ImageSquare,
  MapPin,
  MicrophoneStage,
  Plus,
  Storefront,
  Tag,
  Trash,
  UploadSimple,
  UsersThree,
} from '@phosphor-icons/react'
import {
  startTransition,
  useReducer,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type {
  CompanyEventStatus,
  EventAgendaSlot,
  EventCategory,
  EventSpeakerProfile,
  StandHallAssignment,
} from '@/context/CompanyPortalContext'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useAuth } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'

type PriceMode = 'free' | 'paid'

interface EventCreationState {
  step: number
  title: string
  subtitle: string
  bannerDataUrl: string
  date: string
  endDate: string
  startTime: string
  endTime: string
  description: string
  venue: string
  hall: string
  zone: string
  mapUrl: string
  capacity: number
  priceMode: PriceMode
  price: number
  status: CompanyEventStatus
  categories: EventCategory[]
  agenda: EventAgendaSlot[]
  speakers: EventSpeakerProfile[]
  standAssignments: StandHallAssignment[]
}

type RepeatableCollection = 'agenda' | 'speakers' | 'standAssignments'

type EventCreationAction =
  | { type: 'patch'; patch: Partial<EventCreationState> }
  | { type: 'toggleCategory'; category: EventCategory }
  | {
      type: 'updateItem'
      collection: RepeatableCollection
      id: string
      field: string
      value: string | number
    }
  | {
      type: 'addItem'
      collection: RepeatableCollection
      item: EventAgendaSlot | EventSpeakerProfile | StandHallAssignment
    }
  | { type: 'removeItem'; collection: RepeatableCollection; id: string }

const categories: EventCategory[] = [
  'Texnologiya',
  'Kənd Təsərrüfatı',
  'Reklam',
  'Maliyyə & B2B',
]

const steps = [
  { title: 'Təqdimat', detail: 'Ad, vizual və kateqoriya', icon: ImageSquare },
  { title: 'Məkan və bilet', detail: 'Tarix, ünvan və tutum', icon: MapPin },
  { title: 'Proqram', detail: 'Agenda və spikerlər', icon: MicrophoneStage },
  { title: 'Stendlər', detail: 'Zallar və son yoxlama', icon: Storefront },
]

function createItemId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

const initialState: EventCreationState = {
  step: 0,
  title: '',
  subtitle: '',
  bannerDataUrl: '',
  date: '',
  endDate: '',
  startTime: '09:00',
  endTime: '18:00',
  description: '',
  venue: '',
  hall: '',
  zone: '',
  mapUrl: '',
  capacity: 300,
  priceMode: 'free',
  price: 0,
  status: 'draft',
  categories: ['Texnologiya'],
  agenda: [{ id: 'agenda-initial', time: '09:30', title: '', speaker: '' }],
  speakers: [{ id: 'speaker-initial', name: '', role: '', avatarUrl: '' }],
  standAssignments: [{ id: 'hall-initial', hall: 'Zal A', count: 12 }],
}

function eventCreationReducer(
  state: EventCreationState,
  action: EventCreationAction,
): EventCreationState {
  switch (action.type) {
    case 'patch':
      return { ...state, ...action.patch }
    case 'toggleCategory':
      return {
        ...state,
        categories: state.categories.includes(action.category)
          ? state.categories.filter((category) => category !== action.category)
          : [...state.categories, action.category],
      }
    case 'updateItem':
      return {
        ...state,
        [action.collection]: state[action.collection].map((item) =>
          item.id === action.id
            ? { ...item, [action.field]: action.value }
            : item,
        ),
      }
    case 'addItem':
      return {
        ...state,
        [action.collection]: [...state[action.collection], action.item],
      }
    case 'removeItem':
      return {
        ...state,
        [action.collection]: state[action.collection].filter(
          (item) => item.id !== action.id,
        ),
      }
  }
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof ImageSquare
  title: string
  description: string
}) {
  return (
    <div className="border-line/25 flex items-start gap-3 border-b pb-5">
      <span className="bg-accent/10 text-brand dark:text-cyan grid size-11 shrink-0 place-items-center rounded-xl">
        <Icon size={21} weight="duotone" />
      </span>
      <div>
        <h3 className="text-ink text-base font-bold">{title}</h3>
        <p className="text-muted mt-1 text-[10px] leading-5">{description}</p>
      </div>
    </div>
  )
}

export function CompanyEventCreate() {
  const [state, dispatch] = useReducer(eventCreationReducer, initialState)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const { addEvent } = useCompanyPortal()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { account } = useAuth()
  const routeBase = pathname.startsWith('/super-admin')
    ? '/super-admin'
    : account?.type === 'company'
      ? `/${account.username}/dashboard`
      : '/company'
  useDocumentTitle('Yeni tədbir | Şirkət paneli')

  const totalStands = state.standAssignments.reduce(
    (total, assignment) => total + assignment.count,
    0,
  )

  function handleBannerUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        dispatch({ type: 'patch', patch: { bannerDataUrl: reader.result } })
      }
    })
    reader.readAsDataURL(file)
  }

  function handleSpeakerAvatar(
    event: ChangeEvent<HTMLInputElement>,
    speakerId: string,
  ) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        dispatch({
          type: 'updateItem',
          collection: 'speakers',
          id: speakerId,
          field: 'avatarUrl',
          value: reader.result,
        })
      }
    })
    reader.readAsDataURL(file)
  }

  function goNext(event: MouseEvent<HTMLButtonElement>) {
    if (!event.currentTarget.form?.reportValidity()) return
    startTransition(() => {
      dispatch({ type: 'patch', patch: { step: Math.min(3, state.step + 1) } })
    })
  }

  function goBack() {
    startTransition(() => {
      dispatch({ type: 'patch', patch: { step: Math.max(0, state.step - 1) } })
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (state.step < 3 || isSaving) return

    setIsSaving(true)
    setSaveError('')

    try {
      await addEvent({
        title: state.title,
        subtitle: state.subtitle,
        bannerDataUrl: state.bannerDataUrl,
        date: state.date,
        endDate: state.endDate || state.date,
        startTime: state.startTime,
        endTime: state.endTime,
        description: state.description,
        venue: state.venue,
        hall: state.hall,
        zone: state.zone,
        mapUrl: state.mapUrl,
        capacity: state.capacity,
        price: state.priceMode === 'free' ? 'Ödənişsiz' : `₼${state.price}`,
        categories: state.categories,
        agenda: state.agenda.filter((slot) => slot.title.trim()),
        speakers: state.speakers.filter((speaker) => speaker.name.trim()),
        standAssignments: state.standAssignments,
        status: state.status,
      })
      void navigate(`${routeBase}/events`, { replace: true })
    } catch (caught) {
      setSaveError(
        caught instanceof ApiError
          ? caught.message
          : 'Tədbiri yaratmaq mümkün olmadı. Bir az sonra yenidən cəhd edin.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="company-event-builder">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to={`${routeBase}/events`}
            className="text-brand hover:text-accent dark:text-cyan inline-flex items-center gap-1.5 text-[10px] font-bold transition-colors"
          >
            <ArrowLeft size={15} weight="bold" />
            Tədbirlərə qayıt
          </Link>
          <h2 className="text-ink mt-3 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Yeni tədbir dosyesi
          </h2>
          <p className="text-muted mt-2 max-w-[68ch] text-sm leading-6">
            İctimai səhifədən giriş planına qədər bütün tədbir detallarını
            mərhələlərlə hazırlayın.
          </p>
        </div>
        <span className="border-accent/30 bg-accent/8 text-brand dark:text-cyan inline-flex w-fit rounded-full border px-3 py-1.5 text-[9px] font-bold">
          Yayım statusunu son addımda seçin
        </span>
      </div>

      <div className="mt-6 grid gap-5 min-[1180px]:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="border-line/30 bg-surface portal-nav-scroll h-fit overflow-x-auto rounded-3xl border p-3 shadow-[0_18px_55px_rgba(4,23,128,0.06)] min-[1180px]:sticky min-[1180px]:top-28">
          <div className="flex gap-2 min-[1180px]:block min-[1180px]:space-y-1.5">
            {steps.map((step, index) => {
              const Icon = step.icon
              const active = index === state.step
              const completed = index < state.step
              return (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => {
                    if (completed)
                      dispatch({ type: 'patch', patch: { step: index } })
                  }}
                  disabled={index > state.step}
                  className={`flex min-h-16 min-w-[210px] flex-1 items-center gap-3 rounded-2xl px-3 text-left transition-colors min-[1180px]:w-full ${
                    active
                      ? 'bg-deep text-white'
                      : completed
                        ? 'bg-accent/8 text-ink hover:bg-accent/12'
                        : 'text-muted/55'
                  }`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                      active
                        ? 'bg-cyan text-deep'
                        : completed
                          ? 'bg-accent text-white'
                          : 'bg-line/12'
                    }`}
                  >
                    {completed ? (
                      <Check size={17} weight="bold" />
                    ) : (
                      <Icon size={18} weight="duotone" />
                    )}
                  </span>
                  <span>
                    <span className="block text-[11px] font-bold">
                      {index + 1}. {step.title}
                    </span>
                    <span
                      className={`mt-0.5 block text-[8px] ${
                        active ? 'text-white/55' : 'text-muted'
                      }`}
                    >
                      {step.detail}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </aside>

        <form onSubmit={handleSubmit}>
          <div className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)] sm:p-7">
            {state.step === 0 ? (
              <div>
                <SectionHeading
                  icon={ImageSquare}
                  title="Tədbirin təqdimatı"
                  description="İştirakçının tədbir kataloqunda ilk görəcəyi məlumatları əlavə edin."
                />
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <label className="sm:col-span-2">
                    <span className="company-field-label">Tədbirin adı</span>
                    <input
                      className="portal-input"
                      value={state.title}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { title: event.target.value },
                        })
                      }
                      placeholder="Məsələn, Baku Future Forum 2027"
                      required
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="company-field-label">Qısa alt başlıq</span>
                    <input
                      className="portal-input"
                      value={state.subtitle}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { subtitle: event.target.value },
                        })
                      }
                      placeholder="Tədbirin məqsədini bir cümlə ilə ifadə edin"
                      required
                    />
                  </label>

                  <div className="sm:col-span-2">
                    <span className="company-field-label">
                      Banner / cover şəkli
                    </span>
                    <label className="border-line/35 bg-canvas/45 hover:border-accent relative flex min-h-52 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed transition-colors">
                      {state.bannerDataUrl ? (
                        <img
                          src={state.bannerDataUrl}
                          alt="Tədbir banner önbaxışı"
                          className="absolute inset-0 size-full object-cover"
                        />
                      ) : (
                        <span className="text-muted flex flex-col items-center px-5 text-center">
                          <span className="bg-accent/10 text-brand dark:text-cyan grid size-12 place-items-center rounded-2xl">
                            <UploadSimple size={23} weight="duotone" />
                          </span>
                          <span className="text-ink mt-3 text-xs font-bold">
                            Banner şəkli seçin
                          </span>
                          <span className="mt-1 text-[9px]">
                            Tövsiyə: 1600 × 900, JPG və ya PNG
                          </span>
                        </span>
                      )}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleBannerUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <label className="sm:col-span-2">
                    <span className="company-field-label">Ətraflı təsvir</span>
                    <textarea
                      className="portal-input min-h-36 resize-y"
                      value={state.description}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { description: event.target.value },
                        })
                      }
                      placeholder="Mövzu, auditoriya və iştirakçıların əldə edəcəyi nəticələr..."
                      required
                    />
                  </label>

                  <fieldset className="sm:col-span-2">
                    <legend className="company-field-label flex items-center gap-1.5">
                      <Tag size={14} /> Kateqoriya teqləri
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((category) => {
                        const selected = state.categories.includes(category)
                        return (
                          <button
                            key={category}
                            type="button"
                            onClick={() =>
                              dispatch({ type: 'toggleCategory', category })
                            }
                            aria-pressed={selected}
                            className={`min-h-10 rounded-xl border px-3 text-[10px] font-bold transition-colors ${
                              selected
                                ? 'border-accent bg-accent text-white'
                                : 'border-line/35 bg-canvas/50 text-muted hover:border-accent hover:text-ink'
                            }`}
                          >
                            {category}
                          </button>
                        )
                      })}
                    </div>
                  </fieldset>
                </div>
              </div>
            ) : null}

            {state.step === 1 ? (
              <div>
                <SectionHeading
                  icon={MapPin}
                  title="Tarix, məkan və bilet"
                  description="Tədbirin vaxt çərçivəsini, fiziki yerləşməsini və giriş modelini qurun."
                />
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <label>
                    <span className="company-field-label">Başlama tarixi</span>
                    <input
                      type="date"
                      className="portal-input cursor-pointer"
                      value={state.date}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { date: event.target.value },
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    <span className="company-field-label">Bitmə tarixi</span>
                    <input
                      type="date"
                      className="portal-input cursor-pointer"
                      value={state.endDate}
                      min={state.date}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { endDate: event.target.value },
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    <span className="company-field-label">Başlama saatı</span>
                    <input
                      type="time"
                      className="portal-input cursor-pointer"
                      value={state.startTime}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { startTime: event.target.value },
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    <span className="company-field-label">Bitmə saatı</span>
                    <input
                      type="time"
                      className="portal-input cursor-pointer"
                      value={state.endTime}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { endTime: event.target.value },
                        })
                      }
                      required
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="company-field-label">Məkan və ünvan</span>
                    <input
                      className="portal-input"
                      value={state.venue}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { venue: event.target.value },
                        })
                      }
                      placeholder="Məkanın adı, küçə və şəhər"
                      required
                    />
                  </label>
                  <label>
                    <span className="company-field-label">Zal</span>
                    <input
                      className="portal-input"
                      value={state.hall}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { hall: event.target.value },
                        })
                      }
                      placeholder="Əsas zal"
                      required
                    />
                  </label>
                  <label>
                    <span className="company-field-label">Zona</span>
                    <input
                      className="portal-input"
                      value={state.zone}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { zone: event.target.value },
                        })
                      }
                      placeholder="Networking Zone A"
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="company-field-label">Xəritə linki</span>
                    <input
                      type="url"
                      maxLength={2048}
                      className="portal-input"
                      value={state.mapUrl}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { mapUrl: event.target.value },
                        })
                      }
                      placeholder="https://maps.google.com/..."
                    />
                  </label>
                  <label>
                    <span className="company-field-label">
                      Maksimum iştirakçı
                    </span>
                    <input
                      type="number"
                      min={1}
                      className="portal-input"
                      value={state.capacity}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: { capacity: Number(event.target.value) },
                        })
                      }
                      required
                    />
                  </label>
                  <fieldset>
                    <legend className="company-field-label">
                      Qiymət modeli
                    </legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(['free', 'paid'] as const).map((mode) => (
                        <label
                          key={mode}
                          className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border text-[10px] font-bold ${
                            state.priceMode === mode
                              ? 'border-accent bg-accent/10 text-brand dark:text-cyan'
                              : 'border-line/35 text-muted'
                          }`}
                        >
                          <input
                            type="radio"
                            name="priceMode"
                            value={mode}
                            checked={state.priceMode === mode}
                            onChange={() =>
                              dispatch({
                                type: 'patch',
                                patch: { priceMode: mode },
                              })
                            }
                            className="sr-only"
                          />
                          {mode === 'free' ? 'Ödənişsiz' : 'Ödənişli'}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {state.priceMode === 'paid' ? (
                    <label className="sm:col-start-2">
                      <span className="company-field-label">
                        Bilet qiyməti (₼)
                      </span>
                      <input
                        type="number"
                        min={1}
                        step="0.01"
                        className="portal-input"
                        value={state.price}
                        onChange={(event) =>
                          dispatch({
                            type: 'patch',
                            patch: { price: Number(event.target.value) },
                          })
                        }
                        required
                      />
                    </label>
                  ) : null}
                </div>
              </div>
            ) : null}

            {state.step === 2 ? (
              <div className="space-y-8">
                <div>
                  <SectionHeading
                    icon={CalendarDots}
                    title="Agenda / proqram qurucusu"
                    description="Saat, sessiya və spiker məlumatları ilə tədbir axınını yaradın."
                  />
                  <div className="mt-5 space-y-3">
                    {state.agenda.map((slot, index) => (
                      <div
                        key={slot.id}
                        className="border-line/30 bg-canvas/45 grid gap-3 rounded-2xl border p-3 sm:grid-cols-[105px_minmax(0,1.25fr)_minmax(0,0.85fr)_auto] sm:items-end"
                      >
                        <label>
                          <span className="company-field-label">Saat</span>
                          <input
                            type="time"
                            className="portal-input cursor-pointer"
                            value={slot.time}
                            onChange={(event) =>
                              dispatch({
                                type: 'updateItem',
                                collection: 'agenda',
                                id: slot.id,
                                field: 'time',
                                value: event.target.value,
                              })
                            }
                            required
                          />
                        </label>
                        <label>
                          <span className="company-field-label">
                            Sessiya adı
                          </span>
                          <input
                            className="portal-input"
                            value={slot.title}
                            onChange={(event) =>
                              dispatch({
                                type: 'updateItem',
                                collection: 'agenda',
                                id: slot.id,
                                field: 'title',
                                value: event.target.value,
                              })
                            }
                            placeholder={`Sessiya ${index + 1}`}
                            required
                          />
                        </label>
                        <label>
                          <span className="company-field-label">Spiker</span>
                          <input
                            className="portal-input"
                            value={slot.speaker}
                            onChange={(event) =>
                              dispatch({
                                type: 'updateItem',
                                collection: 'agenda',
                                id: slot.id,
                                field: 'speaker',
                                value: event.target.value,
                              })
                            }
                            placeholder="Ad və soyad"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: 'removeItem',
                              collection: 'agenda',
                              id: slot.id,
                            })
                          }
                          disabled={state.agenda.length === 1}
                          className="grid size-12 place-items-center rounded-xl border border-red-500/20 text-red-500 hover:bg-red-500/8 disabled:opacity-35"
                          aria-label={`${index + 1}-ci agenda sətrini sil`}
                        >
                          <Trash size={17} weight="bold" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'addItem',
                        collection: 'agenda',
                        item: {
                          id: createItemId('agenda'),
                          time: '10:00',
                          title: '',
                          speaker: '',
                        },
                      })
                    }
                    className="border-accent/30 bg-accent/8 text-brand hover:bg-accent dark:text-cyan mt-3 flex min-h-10 items-center gap-2 rounded-xl border px-3 text-[10px] font-bold transition-colors hover:text-white dark:hover:text-white"
                  >
                    <Plus size={15} weight="bold" /> Yeni sessiya
                  </button>
                </div>

                <div>
                  <SectionHeading
                    icon={UsersThree}
                    title="Spiker siyahısı"
                    description="Tədbir səhifəsində göstəriləcək təqdimatçı profillərini əlavə edin."
                  />
                  <div className="mt-5 grid gap-3 lg:grid-cols-2">
                    {state.speakers.map((speaker, index) => (
                      <div
                        key={speaker.id}
                        className="border-line/30 bg-canvas/45 rounded-2xl border p-4"
                      >
                        <div className="flex items-start gap-3">
                          <label className="border-line/30 bg-surface relative grid size-14 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border">
                            {speaker.avatarUrl ? (
                              <img
                                src={speaker.avatarUrl}
                                alt=""
                                className="size-full object-cover"
                              />
                            ) : (
                              <UploadSimple className="text-accent" size={20} />
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(event) =>
                                handleSpeakerAvatar(event, speaker.id)
                              }
                              className="sr-only"
                            />
                          </label>
                          <div className="grid min-w-0 flex-1 gap-3">
                            <input
                              className="portal-input"
                              value={speaker.name}
                              onChange={(event) =>
                                dispatch({
                                  type: 'updateItem',
                                  collection: 'speakers',
                                  id: speaker.id,
                                  field: 'name',
                                  value: event.target.value,
                                })
                              }
                              placeholder="Spikerin adı"
                              aria-label={`${index + 1}-ci spikerin adı`}
                              required
                            />
                            <input
                              className="portal-input"
                              value={speaker.role}
                              onChange={(event) =>
                                dispatch({
                                  type: 'updateItem',
                                  collection: 'speakers',
                                  id: speaker.id,
                                  field: 'role',
                                  value: event.target.value,
                                })
                              }
                              placeholder="Vəzifə və şirkət"
                              aria-label={`${index + 1}-ci spikerin vəzifəsi`}
                              required
                            />
                            <input
                              type="url"
                              className="portal-input"
                              value={
                                speaker.avatarUrl.startsWith('data:')
                                  ? ''
                                  : speaker.avatarUrl
                              }
                              onChange={(event) =>
                                dispatch({
                                  type: 'updateItem',
                                  collection: 'speakers',
                                  id: speaker.id,
                                  field: 'avatarUrl',
                                  value: event.target.value,
                                })
                              }
                              placeholder="və ya avatar URL"
                              aria-label={`${index + 1}-ci spikerin avatar linki`}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: 'removeItem',
                                collection: 'speakers',
                                id: speaker.id,
                              })
                            }
                            disabled={state.speakers.length === 1}
                            className="text-red-500 disabled:opacity-35"
                            aria-label={`${index + 1}-ci spikeri sil`}
                          >
                            <Trash size={16} weight="bold" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'addItem',
                        collection: 'speakers',
                        item: {
                          id: createItemId('speaker'),
                          name: '',
                          role: '',
                          avatarUrl: '',
                        },
                      })
                    }
                    className="border-accent/30 bg-accent/8 text-brand hover:bg-accent dark:text-cyan mt-3 flex min-h-10 items-center gap-2 rounded-xl border px-3 text-[10px] font-bold transition-colors hover:text-white dark:hover:text-white"
                  >
                    <Plus size={15} weight="bold" /> Yeni spiker
                  </button>
                </div>
              </div>
            ) : null}

            {state.step === 3 ? (
              <div>
                <SectionHeading
                  icon={Storefront}
                  title="Stend planı və son yoxlama"
                  description="Sərgi sahəsini zallara bölün və tədbirin ictimai yayım statusunu seçin."
                />

                <div className="mt-6 space-y-3">
                  {state.standAssignments.map((assignment, index) => (
                    <div
                      key={assignment.id}
                      className="border-line/30 bg-canvas/45 grid gap-3 rounded-2xl border p-3 sm:grid-cols-[minmax(0,1fr)_160px_auto] sm:items-end"
                    >
                      <label>
                        <span className="company-field-label">Zal adı</span>
                        <input
                          className="portal-input"
                          value={assignment.hall}
                          onChange={(event) =>
                            dispatch({
                              type: 'updateItem',
                              collection: 'standAssignments',
                              id: assignment.id,
                              field: 'hall',
                              value: event.target.value,
                            })
                          }
                          placeholder={`Zal ${index + 1}`}
                          required
                        />
                      </label>
                      <label>
                        <span className="company-field-label">Stend sayı</span>
                        <input
                          type="number"
                          min={0}
                          className="portal-input"
                          value={assignment.count}
                          onChange={(event) =>
                            dispatch({
                              type: 'updateItem',
                              collection: 'standAssignments',
                              id: assignment.id,
                              field: 'count',
                              value: Number(event.target.value),
                            })
                          }
                          required
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'removeItem',
                            collection: 'standAssignments',
                            id: assignment.id,
                          })
                        }
                        disabled={state.standAssignments.length === 1}
                        className="grid size-12 place-items-center rounded-xl border border-red-500/20 text-red-500 hover:bg-red-500/8 disabled:opacity-35"
                        aria-label={`${index + 1}-ci zalı sil`}
                      >
                        <Trash size={17} weight="bold" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'addItem',
                      collection: 'standAssignments',
                      item: {
                        id: createItemId('hall'),
                        hall: '',
                        count: 0,
                      },
                    })
                  }
                  className="border-accent/30 bg-accent/8 text-brand hover:bg-accent dark:text-cyan mt-3 flex min-h-10 items-center gap-2 rounded-xl border px-3 text-[10px] font-bold transition-colors hover:text-white dark:hover:text-white"
                >
                  <Plus size={15} weight="bold" /> Zal əlavə et
                </button>

                <div className="border-line/30 bg-canvas/45 mt-6 rounded-2xl border p-4">
                  <label>
                    <span className="company-field-label">Yayım statusu</span>
                    <select
                      className="portal-input cursor-pointer"
                      value={state.status}
                      onChange={(event) =>
                        dispatch({
                          type: 'patch',
                          patch: {
                            status: event.target.value as CompanyEventStatus,
                          },
                        })
                      }
                    >
                      <option value="draft">
                        Qaralama — ictimai kataloqda görünmür
                      </option>
                      <option value="scheduled">
                        Yayımla — ictimai kataloqda görünür
                      </option>
                      <option value="live">
                        Aktiv — ictimai kataloqda görünür
                      </option>
                    </select>
                  </label>
                  <p className="text-muted mt-2 text-[9px] leading-4">
                    Qaralama tədbirlər yalnız idarəetmə panelində görünür.
                    Yayımlanmış və aktiv tədbirlər GET /api/events nəticəsinə
                    daxil edilir.
                  </p>
                </div>

                <div className="company-builder-summary mt-7 overflow-hidden rounded-3xl bg-[#041780] p-5 text-white sm:p-6">
                  <p className="text-cyan text-[9px] font-bold tracking-[0.14em] uppercase">
                    Yaradılacaq tədbir
                  </p>
                  <h3 className="mt-2 text-xl font-bold tracking-[-0.035em]">
                    {state.title || 'Adsız tədbir'}
                  </h3>
                  <p className="mt-1 text-[10px] text-white/55">
                    {state.subtitle || 'Alt başlıq əlavə edilməyib'}
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <Clock className="text-cyan" size={17} weight="fill" />
                      <p className="mt-2 text-sm font-bold">
                        {state.startTime}–{state.endTime}
                      </p>
                      <p className="mt-1 text-[8px] text-white/42">Vaxt</p>
                    </div>
                    <div>
                      <UsersThree
                        className="text-cyan"
                        size={17}
                        weight="fill"
                      />
                      <p className="mt-2 text-sm font-bold">{state.capacity}</p>
                      <p className="mt-1 text-[8px] text-white/42">Tutum</p>
                    </div>
                    <div>
                      <MicrophoneStage
                        className="text-cyan"
                        size={17}
                        weight="fill"
                      />
                      <p className="mt-2 text-sm font-bold">
                        {state.agenda.length}
                      </p>
                      <p className="mt-1 text-[8px] text-white/42">Sessiya</p>
                    </div>
                    <div>
                      <Storefront
                        className="text-cyan"
                        size={17}
                        weight="fill"
                      />
                      <p className="mt-2 text-sm font-bold">{totalStands}</p>
                      <p className="mt-1 text-[8px] text-white/42">Stend</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {saveError ? (
            <p
              role="alert"
              aria-live="polite"
              className="mt-4 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-300"
            >
              {saveError}
            </p>
          ) : null}

          <div className="border-line/30 bg-surface mt-4 flex flex-col-reverse gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={goBack}
              disabled={state.step === 0}
              className="border-line/40 text-muted hover:border-accent flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold disabled:opacity-35"
            >
              <ArrowLeft size={16} weight="bold" /> Geri
            </button>
            <span className="text-muted hidden text-[9px] sm:block">
              Addım {state.step + 1} / {steps.length}
            </span>
            {state.step < 3 ? (
              <button
                type="button"
                onClick={goNext}
                className="bg-deep hover:bg-brand flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold text-white transition-colors"
              >
                Davam et <ArrowRight size={16} weight="bold" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSaving}
                className="bg-deep hover:bg-brand flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold text-white transition-colors disabled:opacity-60"
              >
                <Check size={16} weight="bold" />
                {isSaving
                  ? 'Yaradılır…'
                  : state.status === 'draft'
                    ? 'Qaralama kimi saxla'
                    : 'Tədbiri yarat və yayımla'}
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  )
}
