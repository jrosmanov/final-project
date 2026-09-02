import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowLeft,
  ArrowRight,
  CreditCard,
  Briefcase,
  CheckCircle,
  Code,
  IdentificationBadge,
  LockKey,
  PaintBrush,
  ShieldCheck,
  Ticket,
  User,
  UsersThree,
  X,
} from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useReducer, type FormEvent } from 'react'
import { QrCode } from '@/components/portal/QrCode'
import type { EventRecord } from '@/data/events'

type RegistrationType = 'guest' | 'participant'
type RegistrationStep = 'choice' | 'details' | 'payment' | 'confirmation'
type TechRole = 'Developer' | 'PM' | 'Designer'

interface RegistrationState {
  step: RegistrationStep
  type: RegistrationType | null
  techRole: TechRole
  bio: string
  social: string
  cardHolder: string
  cardNumber: string
  expiry: string
  cvc: string
}

type RegistrationAction =
  | { type: 'selectType'; registrationType: RegistrationType; paid: boolean }
  | {
      type: 'setField'
      field: keyof Omit<RegistrationState, 'step' | 'type'>
      value: string
    }
  | { type: 'continueDetails'; paid: boolean }
  | { type: 'confirmPayment' }
  | { type: 'back' }
  | { type: 'reset' }

const initialState: RegistrationState = {
  step: 'choice',
  type: null,
  techRole: 'Developer',
  bio: '',
  social: '',
  cardHolder: '',
  cardNumber: '',
  expiry: '',
  cvc: '',
}

const techRoles = [
  { value: 'Developer', icon: Code },
  { value: 'PM', icon: Briefcase },
  { value: 'Designer', icon: PaintBrush },
] as const

function registrationReducer(
  state: RegistrationState,
  action: RegistrationAction,
): RegistrationState {
  switch (action.type) {
    case 'selectType':
      return {
        ...state,
        type: action.registrationType,
        step:
          action.registrationType === 'participant'
            ? 'details'
            : action.paid
              ? 'payment'
              : 'confirmation',
      }
    case 'setField':
      return { ...state, [action.field]: action.value }
    case 'continueDetails':
      return { ...state, step: action.paid ? 'payment' : 'confirmation' }
    case 'confirmPayment':
      return { ...state, step: 'confirmation' }
    case 'back':
      return {
        ...state,
        step:
          state.step === 'payment' && state.type === 'participant'
            ? 'details'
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
}

export function RegistrationDialog({
  event,
  open,
  onOpenChange,
}: RegistrationDialogProps) {
  const [state, dispatch] = useReducer(registrationReducer, initialState)
  const reduceMotion = useReducedMotion()
  const isPaid = event.pricing === 'paid'

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen)
    if (!nextOpen) dispatch({ type: 'reset' })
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
                  {isPaid ? `Bilet: ₼${event.price}` : 'Ödənişsiz bilet'}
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
                initial={reduceMotion ? false : { opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: reduceMotion ? 0 : 0.2 }}
              >
                {state.step === 'choice' ? (
                  <RegistrationChoice
                    event={event}
                    onSelect={(registrationType) =>
                      dispatch({
                        type: 'selectType',
                        registrationType,
                        paid: isPaid,
                      })
                    }
                  />
                ) : null}
                {state.step === 'details' ? (
                  <ParticipantDetails
                    state={state}
                    onFieldChange={(field, value) =>
                      dispatch({ type: 'setField', field, value })
                    }
                    onBack={() => dispatch({ type: 'back' })}
                    onContinue={() =>
                      dispatch({ type: 'continueDetails', paid: isPaid })
                    }
                  />
                ) : null}
                {state.step === 'payment' ? (
                  <PaymentStep
                    event={event}
                    state={state}
                    onFieldChange={(field, value) =>
                      dispatch({ type: 'setField', field, value })
                    }
                    onBack={() => dispatch({ type: 'back' })}
                    onConfirm={() => dispatch({ type: 'confirmPayment' })}
                  />
                ) : null}
                {state.step === 'confirmation' && state.type ? (
                  <ConfirmationStep
                    event={event}
                    registrationType={state.type}
                    onClose={() => handleOpenChange(false)}
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function RegistrationChoice({
  event,
  onSelect,
}: {
  event: EventRecord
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
            {event.pricing === 'paid'
              ? `₼${event.price} ödəyərək davam et`
              : 'Dərhal təsdiqlə'}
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

interface ParticipantDetailsProps {
  state: RegistrationState
  onFieldChange: (
    field: keyof Omit<RegistrationState, 'step' | 'type'>,
    value: string,
  ) => void
  onBack: () => void
  onContinue: () => void
}

function ParticipantDetails({
  state,
  onFieldChange,
  onBack,
  onContinue,
}: ParticipantDetailsProps) {
  const isValid =
    state.bio.trim().length >= 20 && state.social.trim().length > 0

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isValid) onContinue()
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2 className="text-ink text-lg font-semibold">
        İştirakçı profilinizi tamamlayın
      </h2>
      <p className="text-muted mt-1 text-sm leading-6">
        Bu məlumatlar müraciətin qiymətləndirilməsi və iştirakçılar kataloqu
        üçün istifadə olunur.
      </p>

      <fieldset className="mt-5">
        <legend className="text-ink mb-2 text-sm font-semibold">
          Texnologiya rolu
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {techRoles.map((role) => {
            const selected = state.techRole === role.value
            const Icon = role.icon
            return (
              <button
                key={role.value}
                type="button"
                onClick={() => onFieldChange('techRole', role.value)}
                aria-pressed={selected}
                className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  selected
                    ? 'border-brand bg-brand text-white'
                    : 'border-line/45 bg-surface text-muted hover:border-accent hover:text-ink'
                }`}
              >
                <Icon size={18} weight={selected ? 'fill' : 'regular'} />
                {role.value}
                {selected ? (
                  <CheckCircle className="ml-auto" size={15} weight="fill" />
                ) : null}
              </button>
            )
          })}
        </div>
      </fieldset>

      <label className="mt-5 block">
        <span className="text-ink mb-2 block text-sm font-semibold">Bio</span>
        <textarea
          value={state.bio}
          onChange={(event) => onFieldChange('bio', event.target.value)}
          required
          minLength={20}
          maxLength={240}
          rows={4}
          placeholder="Təcrübəniz və tədbirdə tanış olmaq istədiyiniz insanlar haqqında yazın"
          className="portal-input resize-none"
        />
        <span className="text-muted mt-1 block text-right text-[11px]">
          {state.bio.length}/240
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
        />
      </label>

      <DialogActions onBack={onBack}>
        <button
          type="submit"
          disabled={!isValid}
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
  state: RegistrationState
  onFieldChange: (
    field: keyof Omit<RegistrationState, 'step' | 'type'>,
    value: string,
  ) => void
  onBack: () => void
  onConfirm: () => void
}

function PaymentStep({
  event,
  state,
  onFieldChange,
  onBack,
  onConfirm,
}: PaymentStepProps) {
  const isValid =
    state.cardHolder.trim().length >= 3 &&
    state.cardNumber.replaceAll(' ', '').length === 16 &&
    state.expiry.length === 5 &&
    state.cvc.length === 3

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (isValid) onConfirm()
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
            Demo checkout heç bir real ödəniş emal etmir. İstənilən test kartı
            məlumatından istifadə edin.
          </p>
        </div>
      </div>

      <div className="from-deep to-brand mt-5 rounded-2xl bg-gradient-to-br p-5 text-white shadow-[0_18px_45px_rgba(122,58,208,0.22)]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs text-white/68">Ödəniləcək məbləğ</span>
          <ShieldCheck className="text-cyan" size={22} weight="fill" />
        </div>
        <p className="mt-2 text-3xl font-semibold">₼{event.price}</p>
        <p className="mt-4 text-xs text-white/72">{event.title}</p>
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
            placeholder="EMIN NOVRUZOV"
            className="portal-input uppercase"
          />
        </label>
        <label className="sm:col-span-2">
          <span className="text-ink mb-2 block text-sm font-semibold">
            Kart nömrəsi
          </span>
          <input
            value={state.cardNumber}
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
                event.target.value.replace(/\D/g, '').slice(0, 3),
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
          ₼{event.price} ödə və təsdiqlə
          <ArrowRight size={18} weight="bold" />
        </button>
      </DialogActions>
    </form>
  )
}

function ConfirmationStep({
  event,
  registrationType,
  onClose,
}: {
  event: EventRecord
  registrationType: RegistrationType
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
          ? 'Tədbir girişiniz hazırdır. Networking imkanları təşkilatçı təsdiqindən sonra kabinetinizdə açılacaq.'
          : 'QR kodu tədbir girişində göstərin. Biletiniz istifadəçi kabinetinizdə də saxlanılıb.'}
      </p>

      <div className="border-line/35 bg-surface/72 mx-auto mt-6 flex max-w-md flex-col items-center rounded-3xl border p-5 shadow-[0_18px_48px_rgba(122,58,208,0.08)] sm:flex-row sm:gap-5 sm:text-left">
        <QrCode
          value={`temas://event/${event.id}/${registrationType}/demo-ticket-0842`}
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
            TKT-{event.id.slice(0, 6).toUpperCase()}-0842
          </p>
        </div>
      </div>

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
        <Ticket size={18} weight="fill" />
        Bileti yadda saxla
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
