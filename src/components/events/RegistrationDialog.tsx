import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowLeft,
  ArrowRight,
  CreditCard,
  CheckCircle,
  EnvelopeSimple,
  IdentificationBadge,
  LockKey,
  ShieldCheck,
  Ticket,
  User,
  UsersThree,
  X,
} from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  useCallback,
  useEffect,
  useReducer,
  useState,
  type FormEvent,
} from 'react'
import { QrCode } from '@/components/portal/QrCode'
import type { EventRecord, EventTicketType } from '@/data/events'
import type { MyEventRegistration } from '@/data/myEvents'
import { professionalRoles } from '@/data/professionalRoles'
import { ApiError, meApi, publicApi } from '@/services/api'
import { useAuth } from '@/hooks/useAuth'

type RegistrationType = 'guest' | 'participant'
type RegistrationStep =
  'tickets' | 'choice' | 'details' | 'payment' | 'confirmation'
type PaymentToken = 'demo_payment_approved' | 'demo_payment_declined'
type EditableRegistrationField =
  | 'email'
  | 'techRole'
  | 'bio'
  | 'social'
  | 'cardHolder'
  | 'cardNumber'
  | 'expiry'
  | 'cvc'

interface RegistrationState {
  step: RegistrationStep
  selectedTicketId: string
  type: RegistrationType | null
  email: string
  techRole: string
  bio: string
  social: string
  cardHolder: string
  cardNumber: string
  expiry: string
  cvc: string
}

type RegistrationAction =
  | { type: 'selectTicket'; ticketTypeId: string }
  | { type: 'continueTicket' }
  | { type: 'selectType'; registrationType: RegistrationType }
  | {
      type: 'setField'
      field: EditableRegistrationField
      value: string
    }
  | { type: 'prefillEmail'; value: string }
  | { type: 'continueDetails'; paid: boolean }
  | { type: 'confirmPayment' }
  | { type: 'back' }
  | { type: 'reset' }

const initialState: RegistrationState = {
  step: 'tickets',
  selectedTicketId: '',
  type: null,
  email: '',
  techRole: '',
  bio: '',
  social: '',
  cardHolder: '',
  cardNumber: '',
  expiry: '',
  cvc: '',
}

function registrationReducer(
  state: RegistrationState,
  action: RegistrationAction,
): RegistrationState {
  switch (action.type) {
    case 'selectTicket':
      return { ...state, selectedTicketId: action.ticketTypeId }
    case 'continueTicket':
      return state.selectedTicketId ? { ...state, step: 'choice' } : state
    case 'selectType':
      return {
        ...state,
        type: action.registrationType,
        step: 'details',
      }
    case 'setField':
      return { ...state, [action.field]: action.value }
    case 'prefillEmail':
      return state.email.trim() ? state : { ...state, email: action.value }
    case 'continueDetails':
      return { ...state, step: action.paid ? 'payment' : 'confirmation' }
    case 'confirmPayment':
      return {
        ...state,
        step: 'confirmation',
        cardHolder: '',
        cardNumber: '',
        expiry: '',
        cvc: '',
      }
    case 'back':
      return {
        ...state,
        step:
          state.step === 'payment'
            ? 'details'
            : state.step === 'choice'
              ? 'tickets'
              : 'choice',
      }
    case 'reset':
      return initialState
  }
}

interface RegistrationDialogProps {
  event: EventRecord
  open: boolean
  onOpenChange: (open: boolean) => void
  onRegistrationComplete?: () => void
}

export function RegistrationDialog({
  event,
  open,
  onOpenChange,
  onRegistrationComplete,
}: RegistrationDialogProps) {
  const [state, dispatch] = useReducer(registrationReducer, initialState)
  const { account, refresh } = useAuth()
  const [registration, setRegistration] = useState<MyEventRegistration | null>(
    null,
  )
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [ticketTypes, setTicketTypes] = useState<EventTicketType[]>([])
  const [ticketsLoading, setTicketsLoading] = useState(false)
  const [ticketsError, setTicketsError] = useState('')
  const reduceMotion = useReducedMotion()
  const eventIdentifier = event.eventId ?? event.id
  const accountEmail = account?.type === 'user' ? account.email : ''
  const selectedTicket = ticketTypes.find(
    (ticket) => ticket.id === state.selectedTicketId,
  )
  const isPaid = (selectedTicket?.price ?? 0) > 0

  const loadTicketTypes = useCallback(
    async (signal?: AbortSignal) => {
      setTicketsLoading(true)
      setTicketsError('')
      try {
        const tickets = await publicApi.eventTicketTypes(
          eventIdentifier,
          signal,
        )
        setTicketTypes(tickets)
        return tickets
      } catch (caught) {
        if ((caught as Error)?.name === 'AbortError') return []
        const message =
          caught instanceof ApiError
            ? caught.message
            : 'Bilet növlərini yükləmək mümkün olmadı.'
        setTicketsError(message)
        return []
      } finally {
        if (!signal?.aborted) setTicketsLoading(false)
      }
    },
    [eventIdentifier],
  )

  useEffect(() => {
    if (!open) return

    const controller = new AbortController()
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return
      dispatch({ type: 'reset' })
      setTicketTypes([])
      setSubmitError('')
      void loadTicketTypes(controller.signal)
      if (accountEmail) {
        dispatch({ type: 'prefillEmail', value: accountEmail })
      }
      void meApi
        .registrations(controller.signal)
        .then((registrations) => {
          if (controller.signal.aborted) return
          const existingEmail = registrations.find((item) =>
            item.email.trim(),
          )?.email
          if (existingEmail) {
            dispatch({ type: 'prefillEmail', value: existingEmail })
          }
        })
        .catch(() => undefined)
    })
    return () => controller.abort()
  }, [accountEmail, eventIdentifier, loadTicketTypes, open])

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen)
    if (!nextOpen) {
      if (registration) onRegistrationComplete?.()
      dispatch({ type: 'reset' })
      setRegistration(null)
      setSubmitError('')
      setTicketTypes([])
      setTicketsError('')
    }
  }

  async function completeRegistration(
    type: RegistrationType,
    paymentToken?: PaymentToken,
  ) {
    if (submitting || !selectedTicket || selectedTicket.soldOut) return

    setSubmitting(true)
    setSubmitError('')
    try {
      if (type === 'participant') {
        await meApi.updateProfile({
          role: state.techRole,
          bio: state.bio,
          linkedin: state.social,
        })
      }
      const created = await meApi.register({
        eventId: eventIdentifier,
        ticketTypeId: selectedTicket.id,
        registrationType: type,
        email: state.email.trim(),
        jobRole: type === 'participant' ? state.techRole : undefined,
        paymentToken,
      })
      if (type === 'participant') await refresh()
      setRegistration(created)
      dispatch({ type: 'confirmPayment' })
      void loadTicketTypes()
    } catch (caught) {
      setSubmitError(
        caught instanceof ApiError
          ? caught.message
          : 'Qeydiyyatı tamamlamaq mümkün olmadı.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="registration-overlay bg-deep/72 fixed inset-0 z-50 backdrop-blur-md" />
        <Dialog.Content
          className="registration-dialog bg-canvas border-cyan/45 fixed right-0 bottom-0 left-0 z-50 max-h-[94dvh] overflow-y-auto rounded-t-3xl border shadow-[0_32px_110px_rgba(122,58,208,0.45)] sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-[720px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
          aria-describedby="registration-description"
        >
          <header className="border-line/35 bg-canvas/92 sticky top-0 z-[1] flex items-start justify-between gap-5 border-b px-5 py-5 backdrop-blur-xl sm:px-7 sm:py-6">
            <div className="min-w-0">
              <Dialog.Title className="text-ink text-xl font-semibold tracking-[-0.025em] sm:text-2xl">
                Tədbirə Qeydiyyat
              </Dialog.Title>
              <Dialog.Description
                id="registration-description"
                className="text-muted mt-1 text-xs leading-5 sm:text-sm"
              >
                {event.title}
              </Dialog.Description>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="border-line/45 bg-surface text-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold">
                  <Ticket size={15} weight="fill" />
                  {selectedTicket
                    ? `${selectedTicket.name}: ${selectedTicket.price > 0 ? `₼${selectedTicket.price}` : 'Ödənişsiz'}`
                    : 'Bilet növünü seçin'}
                </span>
                {isPaid ? (
                  <span className="border-cyan/45 bg-cyan/12 text-deep portal-success-text inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold">
                    <CreditCard size={15} weight="fill" />
                    Təhlükəsiz demo ödəniş
                  </span>
                ) : null}
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="border-line/50 bg-surface text-muted hover:border-accent hover:text-ink grid size-10 shrink-0 place-items-center rounded-xl border transition-colors"
                aria-label="Qeydiyyat pəncərəsini bağla"
              >
                <X size={19} weight="bold" />
              </button>
            </Dialog.Close>
          </header>

          <div className="p-5 sm:p-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={state.step}
                className={submitting ? 'pointer-events-none opacity-60' : ''}
                initial={reduceMotion ? false : { opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: reduceMotion ? 0 : 0.2 }}
              >
                {state.step === 'tickets' ? (
                  <TicketSelectionStep
                    tickets={ticketTypes}
                    loading={ticketsLoading}
                    error={ticketsError}
                    selectedTicketId={state.selectedTicketId}
                    onSelect={(ticketTypeId) =>
                      dispatch({ type: 'selectTicket', ticketTypeId })
                    }
                    onRetry={() => void loadTicketTypes()}
                    onContinue={() => dispatch({ type: 'continueTicket' })}
                  />
                ) : null}
                {state.step === 'choice' ? (
                  <RegistrationChoice
                    ticket={selectedTicket!}
                    onSelect={(registrationType) => {
                      dispatch({
                        type: 'selectType',
                        registrationType,
                      })
                    }}
                  />
                ) : null}
                {state.step === 'details' ? (
                  <RegistrationDetails
                    state={state}
                    onFieldChange={(field, value) =>
                      dispatch({ type: 'setField', field, value })
                    }
                    onBack={() => dispatch({ type: 'back' })}
                    onContinue={() => {
                      if (isPaid) {
                        dispatch({ type: 'continueDetails', paid: true })
                      } else if (state.type) {
                        void completeRegistration(state.type)
                      }
                    }}
                  />
                ) : null}
                {state.step === 'payment' ? (
                  <PaymentStep
                    event={event}
                    ticket={selectedTicket!}
                    state={state}
                    onFieldChange={(field, value) =>
                      dispatch({ type: 'setField', field, value })
                    }
                    onBack={() => dispatch({ type: 'back' })}
                    onConfirm={(paymentToken) => {
                      if (state.type) {
                        void completeRegistration(state.type, paymentToken)
                      }
                    }}
                  />
                ) : null}
                {state.step === 'confirmation' && state.type ? (
                  <ConfirmationStep
                    event={event}
                    registrationType={state.type}
                    registration={registration}
                    ticket={selectedTicket!}
                    onClose={() => handleOpenChange(false)}
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
            {submitError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-300"
              >
                {submitError}
              </p>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function TicketSelectionStep({
  tickets,
  loading,
  error,
  selectedTicketId,
  onSelect,
  onRetry,
  onContinue,
}: {
  tickets: EventTicketType[]
  loading: boolean
  error: string
  selectedTicketId: string
  onSelect: (ticketTypeId: string) => void
  onRetry: () => void
  onContinue: () => void
}) {
  return (
    <section>
      <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
        Addım 1 · Bilet seçimi
      </p>
      <h2 className="text-ink mt-2 text-xl font-semibold">
        Bilet növünü seçin
      </h2>
      <p className="text-muted mt-1 text-sm leading-6">
        Qiymət və qalan yer seçdiyiniz tədbirin canlı bilet məlumatlarından
        hesablanır.
      </p>

      {loading ? (
        <div
          className="border-line/40 bg-surface/65 mt-5 rounded-2xl border px-5 py-10 text-center"
          aria-live="polite"
        >
          <p className="text-muted animate-pulse text-sm font-medium">
            Bilet növləri yüklənir...
          </p>
        </div>
      ) : error ? (
        <div className="mt-5 rounded-2xl border border-red-500/25 bg-red-500/8 p-5 text-center">
          <p className="text-sm font-medium text-red-600 dark:text-red-300">
            {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="border-line/45 bg-surface text-ink mt-4 min-h-10 rounded-xl border px-4 text-xs font-semibold"
          >
            Yenidən yoxla
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className="border-line/40 bg-surface/65 mt-5 rounded-2xl border px-5 py-10 text-center">
          <Ticket className="text-accent mx-auto" size={30} weight="duotone" />
          <p className="text-ink mt-3 text-sm font-semibold">
            Bu tədbir üçün aktiv bilet növü tapılmadı.
          </p>
        </div>
      ) : (
        <div
          className="mt-5 grid gap-3"
          role="radiogroup"
          aria-label="Bilet növləri"
        >
          {tickets.map((ticket) => {
            const selected = ticket.id === selectedTicketId
            return (
              <button
                key={ticket.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={ticket.soldOut}
                onClick={() => onSelect(ticket.id)}
                className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-[border-color,transform,box-shadow] sm:p-5 ${
                  selected
                    ? 'border-accent bg-accent/8 shadow-[0_16px_38px_rgba(122,58,208,0.14)]'
                    : 'border-line/45 bg-surface/75 hover:border-accent hover:-translate-y-0.5'
                } disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0`}
              >
                <span className="absolute top-0 bottom-0 left-0 w-1 bg-gradient-to-b from-[#059fd2] to-[#b366f0]" />
                <span className="flex items-start justify-between gap-4 pl-2">
                  <span className="min-w-0">
                    <span className="text-ink flex items-center gap-2 text-base font-semibold">
                      {ticket.name}
                      {selected ? (
                        <CheckCircle
                          className="text-accent shrink-0"
                          size={18}
                          weight="fill"
                        />
                      ) : null}
                    </span>
                    {ticket.privileges.length ? (
                      <span className="text-muted mt-1 block text-xs leading-5">
                        {ticket.privileges.slice(0, 2).join(' · ')}
                      </span>
                    ) : null}
                    <span
                      className={`mt-3 block text-[11px] font-semibold ${
                        ticket.soldOut
                          ? 'text-red-500'
                          : 'text-brand portal-accent-text'
                      }`}
                    >
                      {ticket.soldOut
                        ? 'Satılıb'
                        : ticket.remaining === null
                          ? 'Limitsiz yer'
                          : `${ticket.remaining} yer qalıb`}
                    </span>
                  </span>
                  <span className="text-ink shrink-0 text-2xl font-semibold tracking-[-0.04em]">
                    {ticket.price > 0 ? `₼${ticket.price}` : 'Pulsuz'}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {tickets.length > 0 && !loading && !error ? (
        <div className="border-line/30 mt-6 flex justify-end border-t pt-5">
          <button
            type="button"
            disabled={!selectedTicketId}
            onClick={onContinue}
            className="from-deep to-accent flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          >
            Davam et
            <ArrowRight size={18} weight="bold" />
          </button>
        </div>
      ) : null}
    </section>
  )
}

function RegistrationChoice({
  ticket,
  onSelect,
}: {
  ticket: EventTicketType
  onSelect: (type: RegistrationType) => void
}) {
  return (
    <section>
      <h2 className="text-ink text-lg font-semibold">Qoşulma növünü seçin</h2>
      <p className="text-muted mt-1 text-sm leading-6">
        Hər iki seçim tədbirə giriş verir. İştirakçı müraciəti əlavə networking
        alətlərini təsdiqdən sonra açır.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelect('guest')}
          className="registration-option border-line/45 bg-surface/75 hover:border-accent group rounded-2xl border p-5 text-left transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 active:translate-y-0"
        >
          <span className="bg-brand/8 text-brand portal-accent-text grid size-11 place-items-center rounded-2xl">
            <User size={23} weight="duotone" />
          </span>
          <span className="text-ink mt-5 block text-base font-semibold">
            Qonaq Kimi Qoşul
          </span>
          <span className="text-muted mt-2 block text-xs leading-5">
            Əsas proqram, bilet görünüşü və ani QR giriş kodu.
          </span>
          <span className="text-brand portal-accent-text mt-5 flex items-center gap-1.5 text-xs font-semibold">
            {ticket.price > 0
              ? `₼${ticket.price} ödəyərək davam et`
              : 'Əlaqə məlumatını daxil et'}
            <ArrowRight size={16} weight="bold" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('participant')}
          className="registration-option border-line/45 bg-surface/75 hover:border-accent group rounded-2xl border p-5 text-left transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 active:translate-y-0"
        >
          <span className="bg-accent/12 text-brand portal-accent-text grid size-11 place-items-center rounded-2xl">
            <UsersThree size={23} weight="duotone" />
          </span>
          <span className="text-ink mt-5 block text-base font-semibold">
            İştirakçı Kimi Müraciət Et
          </span>
          <span className="text-muted mt-2 block text-xs leading-5">
            Profil, kataloq və görüş alətləri təsdiqdən sonra açılır.
          </span>
          <span className="text-brand portal-accent-text mt-5 flex items-center gap-1.5 text-xs font-semibold">
            Peşəkar profili tamamla
            <ArrowRight size={16} weight="bold" />
          </span>
        </button>
      </div>
    </section>
  )
}

interface RegistrationDetailsProps {
  state: RegistrationState
  onFieldChange: (field: EditableRegistrationField, value: string) => void
  onBack: () => void
  onContinue: () => void
}

function RegistrationDetails({
  state,
  onFieldChange,
  onBack,
  onContinue,
}: RegistrationDetailsProps) {
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const isParticipant = state.type === 'participant'
  const normalizedEmail = state.email.trim()
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  const roleValid = professionalRoles.some((role) => role === state.techRole)
  const socialValid = (() => {
    if (!state.social.trim()) return false
    try {
      const url = new URL(state.social.trim())
      return url.protocol === 'https:' || url.protocol === 'http:'
    } catch {
      return false
    }
  })()
  const isValid =
    emailValid &&
    (!isParticipant ||
      (roleValid && state.bio.trim().length >= 20 && socialValid))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttemptedSubmit(true)
    if (isValid) onContinue()
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h2 className="text-ink text-lg font-semibold">
        {isParticipant
          ? 'İştirakçı profilinizi tamamlayın'
          : 'Əlaqə məlumatınızı daxil edin'}
      </h2>
      <p className="text-muted mt-1 text-sm leading-6">
        {isParticipant
          ? 'Bu məlumatlar müraciətin qiymətləndirilməsi və iştirakçılar kataloqu üçün istifadə olunur.'
          : 'E-poçt ünvanınız bilet və tədbir qeydiyyatınızla əlaqələndiriləcək.'}
      </p>

      <label className="mt-5 block">
        <span className="text-ink mb-2 flex items-center gap-2 text-sm font-semibold">
          <EnvelopeSimple className="text-accent" size={18} weight="duotone" />
          E-poçt
        </span>
        <input
          name="email"
          type="email"
          value={state.email}
          onChange={(event) => onFieldChange('email', event.target.value)}
          required
          maxLength={191}
          autoComplete="email"
          placeholder="ad@numune.az"
          aria-invalid={attemptedSubmit && !emailValid}
          aria-describedby="registration-email-error"
          className="portal-input"
        />
        <span
          id="registration-email-error"
          className="mt-1 block min-h-4 text-xs font-medium text-red-600 dark:text-red-300"
          aria-live="polite"
        >
          {attemptedSubmit && !emailValid
            ? normalizedEmail
              ? 'Düzgün e-poçt ünvanı daxil edin.'
              : 'E-poçt ünvanı tələb olunur.'
            : ''}
        </span>
      </label>

      {isParticipant ? (
        <>
          <label className="mt-4 block">
            <span className="text-ink mb-2 block text-sm font-semibold">
              İxtisas rolu
            </span>
            <select
              value={state.techRole}
              onChange={(event) =>
                onFieldChange('techRole', event.target.value)
              }
              required
              aria-invalid={attemptedSubmit && !roleValid}
              className="portal-input cursor-pointer"
            >
              <option value="" disabled>
                İxtisas rolunu seçin
              </option>
              {professionalRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <span className="mt-1 block min-h-4 text-xs font-medium text-red-600 dark:text-red-300">
              {attemptedSubmit && !roleValid ? 'İxtisas rolunu seçin.' : ''}
            </span>
          </label>

          <label className="mt-4 block">
            <span className="text-ink mb-2 block text-sm font-semibold">
              Bio
            </span>
            <textarea
              value={state.bio}
              onChange={(event) => onFieldChange('bio', event.target.value)}
              required
              minLength={20}
              maxLength={240}
              rows={4}
              placeholder="Təcrübəniz və tədbirdə tanış olmaq istədiyiniz insanlar haqqında yazın"
              className="portal-input resize-none"
              aria-invalid={attemptedSubmit && state.bio.trim().length < 20}
            />
            <span className="mt-1 flex min-h-4 justify-between gap-3 text-[11px]">
              <span className="font-medium text-red-600 dark:text-red-300">
                {attemptedSubmit && state.bio.trim().length < 20
                  ? 'Bio ən az 20 simvol olmalıdır.'
                  : ''}
              </span>
              <span className="text-muted">{state.bio.length}/240</span>
            </span>
          </label>

          <label className="mt-4 block">
            <span className="text-ink mb-2 block text-sm font-semibold">
              Portfolio və ya LinkedIn
            </span>
            <input
              type="url"
              value={state.social}
              onChange={(event) => onFieldChange('social', event.target.value)}
              required
              placeholder="https://linkedin.com/in/..."
              className="portal-input"
              aria-invalid={attemptedSubmit && !socialValid}
            />
            <span className="mt-1 block min-h-4 text-xs font-medium text-red-600 dark:text-red-300">
              {attemptedSubmit && !socialValid
                ? 'Düzgün portfolio və ya LinkedIn linki daxil edin.'
                : ''}
            </span>
          </label>
        </>
      ) : null}

      <DialogActions onBack={onBack}>
        <button
          type="submit"
          className="from-deep to-accent flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
        >
          Davam et
          <ArrowRight size={18} weight="bold" />
        </button>
      </DialogActions>
    </form>
  )
}

interface PaymentStepProps {
  event: EventRecord
  ticket: EventTicketType
  state: RegistrationState
  onFieldChange: (field: EditableRegistrationField, value: string) => void
  onBack: () => void
  onConfirm: (paymentToken: PaymentToken) => void
}

function isValidCardNumber(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length !== 16) return false

  let sum = 0
  let shouldDouble = false
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index])
    if (shouldDouble) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    shouldDouble = !shouldDouble
  }
  return sum % 10 === 0
}

function isValidExpiry(value: string) {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value)
  if (!match) return false

  const expiryMonth = Number(match[1])
  const expiryYear = 2000 + Number(match[2])
  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()
  return (
    expiryYear > currentYear ||
    (expiryYear === currentYear && expiryMonth >= currentMonth)
  )
}

function formatCardNumber(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim()
}

function PaymentStep({
  event,
  ticket,
  state,
  onFieldChange,
  onBack,
  onConfirm,
}: PaymentStepProps) {
  const cardDigits = state.cardNumber.replace(/\D/g, '')
  const isValid =
    state.cardHolder.trim().length >= 3 &&
    isValidCardNumber(cardDigits) &&
    isValidExpiry(state.expiry) &&
    /^\d{3,4}$/.test(state.cvc)

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (!isValid) return
    onConfirm(
      cardDigits === '4000000000000002'
        ? 'demo_payment_declined'
        : 'demo_payment_approved',
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-start gap-4">
        <span className="bg-accent/12 text-brand portal-accent-text grid size-11 shrink-0 place-items-center rounded-2xl">
          <CreditCard size={24} weight="duotone" />
        </span>
        <div>
          <h2 className="text-ink text-lg font-semibold">Ödəniş simulyatoru</h2>
          <p className="text-muted mt-1 text-sm leading-6">
            Demo checkout heç bir real ödəniş emal etmir. Aşağıdakı test
            kartlarından istifadə edin.
          </p>
          <p className="text-muted mt-2 text-[11px] leading-5">
            Uğurlu test: <code>4242 4242 4242 4242</code> · İmtina testi:{' '}
            <code>4000 0000 0000 0002</code>
          </p>
        </div>
      </div>

      <div className="from-deep to-brand mt-5 rounded-2xl bg-gradient-to-br p-5 text-white shadow-[0_18px_45px_rgba(122,58,208,0.22)]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs text-white/68">Ödəniləcək məbləğ</span>
          <ShieldCheck className="text-cyan" size={22} weight="fill" />
        </div>
        <p className="mt-2 text-3xl font-semibold">₼{ticket.price}</p>
        <p className="mt-4 text-xs text-white/72">
          {event.title} · {ticket.name}
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="text-ink mb-2 block text-sm font-semibold">
            Kart sahibinin adı
          </span>
          <input
            value={state.cardHolder}
            onChange={(event) =>
              onFieldChange('cardHolder', event.target.value)
            }
            required
            autoComplete="cc-name"
            placeholder="AD SOYAD"
            className="portal-input uppercase"
          />
        </label>
        <label className="sm:col-span-2">
          <span className="text-ink mb-2 block text-sm font-semibold">
            Kart nömrəsi
          </span>
          <input
            value={formatCardNumber(state.cardNumber)}
            onChange={(event) =>
              onFieldChange(
                'cardNumber',
                event.target.value.replace(/\D/g, '').slice(0, 16),
              )
            }
            required
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4242 4242 4242 4242"
            className="portal-input"
          />
        </label>
        <label>
          <span className="text-ink mb-2 block text-sm font-semibold">
            Son istifadə tarixi
          </span>
          <input
            value={state.expiry}
            onChange={(event) =>
              onFieldChange(
                'expiry',
                event.target.value
                  .replace(/\D/g, '')
                  .slice(0, 4)
                  .replace(/^(\d{2})(\d)/, '$1/$2'),
              )
            }
            required
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="09/29"
            className="portal-input"
          />
        </label>
        <label>
          <span className="text-ink mb-2 block text-sm font-semibold">CVC</span>
          <input
            value={state.cvc}
            onChange={(event) =>
              onFieldChange(
                'cvc',
                event.target.value.replace(/\D/g, '').slice(0, 4),
              )
            }
            required
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="123"
            className="portal-input"
          />
        </label>
      </div>

      <p className="text-muted mt-4 flex items-center gap-2 text-[11px] leading-5">
        <LockKey size={16} weight="fill" />
        Demo məlumatları saxlanmır və heç bir ödəniş provayderinə göndərilmir.
      </p>

      <DialogActions onBack={onBack}>
        <button
          type="submit"
          disabled={!isValid}
          className="from-deep to-accent flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
        >
          ₼{ticket.price} ödə və qeydiyyatı tamamla
          <ArrowRight size={18} weight="bold" />
        </button>
      </DialogActions>
    </form>
  )
}

function ConfirmationStep({
  event,
  registrationType,
  registration,
  ticket,
  onClose,
}: {
  event: EventRecord
  registrationType: RegistrationType
  registration: MyEventRegistration | null
  ticket: EventTicketType
  onClose: () => void
}) {
  const isParticipant = registrationType === 'participant'

  return (
    <section className="text-center">
      <span className="bg-cyan/16 text-deep portal-success-text border-cyan/45 mx-auto grid size-14 place-items-center rounded-2xl border">
        {isParticipant ? (
          <IdentificationBadge size={29} weight="duotone" />
        ) : (
          <CheckCircle size={29} weight="fill" />
        )}
      </span>
      <h2 className="text-ink mt-4 text-2xl font-semibold tracking-[-0.03em]">
        {isParticipant
          ? 'Müraciətiniz qeydə alındı'
          : 'Qeydiyyatınız təsdiqləndi'}
      </h2>
      <p className="text-muted mx-auto mt-2 max-w-[54ch] text-sm leading-6">
        {isParticipant
          ? 'Müraciətiniz təşkilatçıya göndərildi. Giriş bileti və iştirakçı imkanları yalnız təsdiqdən sonra aktiv olacaq.'
          : 'QR kodu tədbir girişində göstərin. Biletiniz istifadəçi kabinetinizdə də saxlanılıb.'}
      </p>
      <p className="text-brand portal-accent-text mt-3 text-xs font-semibold">
        {ticket.name} · {ticket.price > 0 ? `₼${ticket.price}` : 'Ödənişsiz'}
      </p>

      {isParticipant ? (
        <div className="border-line/35 bg-surface/72 mx-auto mt-6 max-w-md rounded-3xl border p-5 text-left shadow-[0_18px_48px_rgba(122,58,208,0.08)]">
          <p className="text-ink text-sm font-semibold">{event.title}</p>
          <p className="text-muted mt-1 text-xs leading-5">
            {event.dateLabel}
            <br />
            {event.venue}
          </p>
          <p className="text-brand portal-accent-text mt-3 text-xs font-semibold">
            İştirakçı müraciəti · Təsdiq gözləyir
          </p>
        </div>
      ) : (
        <div className="border-line/35 bg-surface/72 mx-auto mt-6 flex max-w-md flex-col items-center rounded-3xl border p-5 shadow-[0_18px_48px_rgba(122,58,208,0.08)] sm:flex-row sm:gap-5 sm:text-left">
          <QrCode
            value={`temas://check-in/${event.id}/${registration?.qrToken ?? ''}`}
            label={`${event.title} giriş QR kodu`}
            size={132}
            className="shrink-0"
          />
          <div className="mt-4 min-w-0 sm:mt-0">
            <p className="text-ink text-sm font-semibold">{event.title}</p>
            <p className="text-muted mt-1 text-xs leading-5">
              {event.dateLabel}
              <br />
              {event.venue}
            </p>
            <p className="text-brand portal-accent-text mt-2 font-mono text-[10px] font-semibold tracking-[0.1em]">
              {registration?.ticketCode ?? 'Bilet yaradılır...'}
            </p>
          </div>
        </div>
      )}

      {isParticipant ? (
        <div className="border-accent/30 bg-accent/8 text-muted mx-auto mt-4 max-w-md rounded-2xl border px-4 py-3 text-left text-xs leading-5">
          <strong className="text-brand portal-accent-text">
            Status: PENDING.
          </strong>{' '}
          Təsdiq barədə bildiriş hesabınıza göndəriləcək.
        </div>
      ) : null}

      <button
        type="button"
        onClick={onClose}
        className="from-deep to-accent mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-6 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        {isParticipant ? (
          <IdentificationBadge size={18} weight="fill" />
        ) : (
          <Ticket size={18} weight="fill" />
        )}
        {isParticipant ? 'Bağla' : 'Bileti yadda saxla'}
      </button>
    </section>
  )
}

function DialogActions({
  onBack,
  children,
}: {
  onBack: () => void
  children: React.ReactNode
}) {
  return (
    <div className="border-line/30 mt-6 flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={onBack}
        className="border-line/50 text-muted hover:border-accent hover:text-ink flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors"
      >
        <ArrowLeft size={18} weight="bold" />
        Geri
      </button>
      {children}
    </div>
  )
}
