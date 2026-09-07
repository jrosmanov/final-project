import {
  ArrowLeft,
  CheckCircle,
  ClockCounterClockwise,
  IdentificationBadge,
  Info,
  Ticket,
  XCircle,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { QrCode } from '@/components/portal/QrCode'
import type { EventRecord } from '@/data/events'
import type { MyEventRegistration } from '@/data/myEvents'
import { useBasePath } from '@/hooks/useBasePath'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePaymentStatusPoller } from '@/hooks/usePaymentStatusPoller'
import { meApi } from '@/services/api'
import { parsePaymentOrderId } from '@/utils/paymentResult'

type LocateState = 'loading' | 'ready' | 'missing'

interface Located {
  registrationId: string
  event: EventRecord
  registration: MyEventRegistration
}

/**
 * Epoint payment result page.
 *
 * The order id from the URL is used only to find the user's registration; the
 * payment state is never read from the URL. The authoritative payment status
 * is polled from the Express backend.
 *
 * Compatible with the FastAPI redirect examples
 * `/payment-result?status=success&order={order_id}` — `status` is ignored.
 */
export function PaymentResultPage() {
  useDocumentTitle('Ödəniş nəticəsi · TƏMAS')
  const base = useBasePath()
  const [search] = useSearchParams()
  const orderId = parsePaymentOrderId(search)
  const [locate, setLocate] = useState<LocateState>(orderId ? 'loading' : 'missing')
  const [located, setLocated] = useState<Located | null>(null)

  useEffect(() => {
    if (!orderId) return
    let active = true

    setLocate('loading')
    void meApi
      .myEvents()
      .then((rows) => {
        if (!active) return
        const match = rows.find(
          (row) => row.registration.paymentOrderId === orderId,
        )
        if (!match) {
          setLocate('missing')
          return
        }
        setLocated({
          registrationId: match.registration.id ?? '',
          event: match.event,
          registration: match.registration,
        })
        setLocate('ready')
      })
      .catch(() => {
        if (active) setLocate('missing')
      })

    return () => {
      active = false
    }
  }, [orderId])

  const poll = usePaymentStatusPoller(
    locate === 'ready' ? located?.registrationId ?? null : null,
  )

  if (locate === 'loading') {
    return (
      <PageShell>
        <LoadingCard text="Ödəniş məlumatları yoxlanılır..." />
      </PageShell>
    )
  }

  if (locate === 'missing' || !located) {
    return (
      <PageShell>
        <ResultCard
          icon={<Info size={30} weight="duotone" />}
          tone="neutral"
          title="Ödəniş məlumatı tapılmadı"
          message="Bu keçid üçün qeydiyyat tapılmadı. Qeydiyyatlarınızı kabinetinizdə yoxlayın."
        >
          <DashboardLink base={base} />
        </ResultCard>
      </PageShell>
    )
  }

  if (poll.phase === 'locating' || poll.phase === 'polling') {
    return (
      <PageShell>
        <LoadingCard text="Ödəniş təsdiqlənir..." />
        <p className="text-muted mt-4 text-center text-sm">
          Ödənişin təsdiqlənməsi gözlənilir...
        </p>
      </PageShell>
    )
  }

  if (poll.phase === 'timeout') {
    return (
      <PageShell>
        <ResultCard
          icon={<ClockIcon />}
          tone="neutral"
          title="Ödəniş hələ təsdiqlənməyib"
          message="Payment status is still being confirmed. You can check your registration later."
        >
          <DashboardLink base={base} />
        </ResultCard>
      </PageShell>
    )
  }

  if (poll.phase === 'error') {
    return (
      <PageShell>
        <ResultCard
          icon={<Info size={30} weight="duotone" />}
          tone="neutral"
          title="Ödəniş məlumatı tapılmadı"
          message="Bu ödəniş üçün qeydiyyat yoxlanıla bilmədi. Kabinetinizdə qeydiyyatlarınıza baxın."
        >
          <DashboardLink base={base} />
        </ResultCard>
      </PageShell>
    )
  }

  // settled
  switch (poll.status) {
    case 'paid':
      return <PaidResult located={located} base={base} />
    case 'failed':
      return (
        <PageShell>
          <ResultCard
            icon={<XCircle size={30} weight="fill" />}
            tone="danger"
            title="Ödəniş uğursuz oldu"
            message="Ödəniş və qeydiyyat tamamlanmadı. Tədbirə qayıdıb yenidən cəhd edə bilərsiniz."
          >
            <Link
              to={`${base}/events`}
              className="from-deep to-accent inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)]"
            >
              <ArrowLeft size={18} weight="bold" />
              Tədbirlərə qayıt
            </Link>
          </ResultCard>
        </PageShell>
      )
    case 'refunded':
      return (
        <PageShell>
          <ResultCard
            icon={<Info size={30} weight="duotone" />}
            tone="neutral"
            title="Ödəniş geri qaytarılıb"
            message="Bu qeydiyyat üzrə ödəniş ləğv edilib və geri qaytarılıb."
          >
            <DashboardLink base={base} />
          </ResultCard>
        </PageShell>
      )
    case 'not_required':
      return (
        <PageShell>
          <ResultCard
            icon={<CheckCircle size={30} weight="fill" />}
            tone="success"
            title="Qeydiyyatınız qəbul olundu"
            message="Bu qeydiyyat üçün ödəniş tələb olunmur."
          >
            <DashboardLink base={base} />
          </ResultCard>
        </PageShell>
      )
    default:
      return (
        <PageShell>
          <ResultCard
            icon={<Info size={30} weight="duotone" />}
            tone="neutral"
            title="Ödəniş vəziyyəti bilinmir"
            message="Ödəniş vəziyyəti hazırda yoxlanıla bilmir. Qeydiyyatlarınıza kabinetinizdən baxa bilərsiniz."
          >
            <DashboardLink base={base} />
          </ResultCard>
        </PageShell>
      )
  }
}

function PaidResult({ located, base }: { located: Located; base: string }) {
  const { event, registration } = located
  const isGuest = registration.registrationType === 'guest'

  return (
    <PageShell>
      <ResultCard
        icon={
          isGuest ? (
            <CheckCircle size={30} weight="fill" />
          ) : (
            <IdentificationBadge size={30} weight="duotone" />
          )
        }
        tone="success"
        title={
          isGuest ? 'Ödəniş təsdiqləndi' : 'Ödəniş uğurla tamamlandı'
        }
        message={
          isGuest
            ? 'Biletiniz aktivdir. QR kodu tədbir girişində göstərin.'
            : 'Payment succeeded, but the registration still needs organizer approval.'
        }
      >
        {isGuest ? (
          <div className="border-line/35 bg-surface/72 mx-auto mt-6 flex max-w-md flex-col items-center rounded-3xl border p-5 shadow-[0_18px_48px_rgba(122,58,208,0.08)] sm:flex-row sm:gap-5 sm:text-left">
            <QrCode
              value={`temas://check-in/${event.id}/${registration.qrToken ?? ''}`}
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
                {registration.ticketCode || 'Bilet hazırlanır...'}
              </p>
            </div>
          </div>
        ) : (
          <div className="border-accent/30 bg-accent/8 text-muted mx-auto mt-6 max-w-md rounded-2xl border px-4 py-3 text-left text-xs leading-5">
            <strong className="text-brand portal-accent-text">
              Status: gözləyir.
            </strong>{' '}
            Təşkilatçı təsdiq etdikdə bilet aktiv olacaq və bildiriş hesabınıza
            göndəriləcək.
          </div>
        )}

        {!isGuest ? (
          <p className="text-muted mx-auto mt-4 max-w-[50ch] text-center text-sm leading-6">
            Ödəniş qəbul olundu, lakin qeydiyyat hələ təşkilatçının təsdiqini
            gözləyir.
          </p>
        ) : null}

        <div className="mt-6 flex justify-center">
          <Link
            to={`${base}/my-events`}
            className="from-deep to-accent inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)]"
          >
            <Ticket size={18} weight="fill" />
            {isGuest ? 'Biletimə bax' : 'Qeydiyyatlarıma bax'}
          </Link>
        </div>
      </ResultCard>
    </PageShell>
  )
}

type CardTone = 'success' | 'danger' | 'neutral'

function ResultCard({
  icon,
  tone,
  title,
  message,
  children,
}: {
  icon: React.ReactNode
  tone: CardTone
  title: string
  message: string
  children?: React.ReactNode
}) {
  const iconClasses: Record<CardTone, string> = {
    success: 'bg-cyan/16 text-deep portal-success-text border-cyan/45',
    danger: 'bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30',
    neutral: 'bg-surface border-line/45 text-muted',
  }
  return (
    <section className="border-line/40 bg-canvas/85 mx-auto w-full max-w-lg rounded-3xl border p-7 text-center shadow-[0_24px_70px_rgba(122,58,208,0.1)] backdrop-blur-xl sm:p-9">
      <span
        className={`mx-auto grid size-14 place-items-center rounded-2xl border ${iconClasses[tone]}`}
      >
        {icon}
      </span>
      <h1 className="text-ink mt-5 text-2xl font-semibold tracking-[-0.03em]">
        {title}
      </h1>
      <p className="text-muted mx-auto mt-2 max-w-[54ch] text-sm leading-6">
        {message}
      </p>
      {children}
    </section>
  )
}

function LoadingCard({ text }: { text: string }) {
  return (
    <div className="mx-auto w-full max-w-lg text-center">
      <div className="border-line/40 bg-canvas/85 mx-auto w-full rounded-3xl border p-9 shadow-[0_24px_70px_rgba(122,58,208,0.1)] backdrop-blur-xl">
        <span className="text-brand portal-accent-text mx-auto grid size-14 animate-pulse place-items-center rounded-2xl bg-accent/12 motion-reduce:animate-none">
          <CheckCircle size={30} weight="fill" />
        </span>
        <p className="text-ink mt-5 text-lg font-semibold">{text}</p>
        <p role="status" className="text-muted mt-2 text-sm">
          Ödəniş vəziyyəti yoxlanılır...
        </p>
      </div>
    </div>
  )
}

function DashboardLink({ base }: { base: string }) {
  return (
    <div className="mt-6 flex justify-center">
      <Link
        to={`${base}`}
        className="border-line/50 text-muted hover:border-accent hover:text-ink inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-colors"
      >
        Kabinetə qayıt
      </Link>
    </div>
  )
}

function ClockIcon() {
  return (
    <span role="img" aria-label="Zaman aşımı">
      <ClockCounterClockwise size={30} weight="duotone" />
    </span>
  )
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-canvas text-ink flex min-h-[100dvh] flex-col items-center justify-center px-5 py-12">
      {children}
    </main>
  )
}