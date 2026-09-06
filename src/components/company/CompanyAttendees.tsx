import {
  Check,
  CheckCircle,
  Clock,
  Copy,
  EnvelopeSimple,
  MagnifyingGlass,
  QrCode as QrCodeIcon,
  Ticket,
  UsersThree,
  X,
  XCircle,
} from '@phosphor-icons/react'
import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { CompanyModal } from '@/components/company/CompanyModal'
import { QrCode } from '@/components/portal/QrCode'
import type {
  ApplicationStatus,
  CompanyApplication,
} from '@/context/CompanyPortalContext'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

type ApplicationFilter = 'all' | ApplicationStatus

const filters: Array<{ value: ApplicationFilter; label: string }> = [
  { value: 'all', label: 'Hamısı' },
  { value: 'pending', label: 'Gözləyən' },
  { value: 'approved', label: 'Təsdiqlənmiş' },
  { value: 'declined', label: 'İmtina edilmiş' },
]

const statusConfig: Record<
  ApplicationStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Gözləyir',
    className:
      'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  },
  approved: {
    label: 'Təsdiqlənib',
    className: 'border-cyan/40 bg-cyan/12 text-brand dark:text-cyan',
  },
  declined: {
    label: 'İmtina edilib',
    className: 'border-red-500/25 bg-red-500/8 text-red-600 dark:text-red-300',
  },
}

export function CompanyAttendees() {
  const { applications, reviewApplication } = useCompanyPortal()
  const [filter, setFilter] = useState<ApplicationFilter>('pending')
  const [query, setQuery] = useState('')
  const [ticketPreview, setTicketPreview] = useState<CompanyApplication | null>(
    null,
  )
  const [ticketCopied, setTicketCopied] = useState(false)
  const deferredQuery = useDeferredValue(
    query.trim().toLocaleLowerCase('az-AZ'),
  )
  useDocumentTitle('İştirakçılar | Şirkət paneli')

  const filteredApplications = applications.filter((application) => {
    const matchesStatus = filter === 'all' || application.status === filter
    const searchable =
      `${application.name} ${application.email} ${application.company} ${application.role} ${application.event}`.toLocaleLowerCase(
        'az-AZ',
      )
    return matchesStatus && searchable.includes(deferredQuery)
  })

  const approvedCount = applications.filter(
    (application) => application.status === 'approved',
  ).length
  const pendingCount = applications.filter(
    (application) => application.status === 'pending',
  ).length

  async function copyTicketId(ticketId: string) {
    try {
      await navigator.clipboard.writeText(ticketId)
      setTicketCopied(true)
      window.setTimeout(() => setTicketCopied(false), 1800)
    } catch {
      setTicketCopied(false)
    }
  }

  return (
    <section>
      <div>
        <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
          Qeydiyyat axını
        </p>
        <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
          Müraciətləri idarə edin
        </h2>
        <p className="text-muted mt-2 max-w-[66ch] text-sm leading-6">
          İştirakçı məlumatlarını nəzərdən keçirin, müraciətləri birbaşa
          təsdiqləyin və ya imtina edin.
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="border-line/30 bg-surface rounded-2xl border p-4">
          <Clock className="text-amber-500" size={20} weight="duotone" />
          <p className="text-ink mt-3 text-2xl font-bold">{pendingCount}</p>
          <p className="text-muted mt-1 text-[10px]">Cavab gözləyir</p>
        </div>
        <div className="border-line/30 bg-surface rounded-2xl border p-4">
          <CheckCircle className="text-accent" size={20} weight="duotone" />
          <p className="text-ink mt-3 text-2xl font-bold">{approvedCount}</p>
          <p className="text-muted mt-1 text-[10px]">Təsdiqlənmiş iştirakçı</p>
        </div>
        <div className="border-line/30 bg-surface rounded-2xl border p-4">
          <UsersThree
            className="text-brand dark:text-cyan"
            size={20}
            weight="duotone"
          />
          <p className="text-ink mt-3 text-2xl font-bold">
            {applications.length}
          </p>
          <p className="text-muted mt-1 text-[10px]">Ümumi müraciət</p>
        </div>
      </div>

      <div className="border-line/30 bg-surface mt-6 rounded-3xl border shadow-[0_18px_55px_rgba(4,23,128,0.06)]">
        <div className="border-line/25 flex flex-col gap-3 border-b p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="portal-nav-scroll flex gap-2 overflow-x-auto pb-1 lg:pb-0">
            {filters.map((item) => {
              const count =
                item.value === 'all'
                  ? applications.length
                  : applications.filter(
                      (application) => application.status === item.value,
                    ).length
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  aria-pressed={filter === item.value}
                  className={`flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-[10px] font-bold transition-colors ${
                    filter === item.value
                      ? 'border-deep bg-deep text-white'
                      : 'border-line/30 bg-canvas/50 text-muted hover:border-accent hover:text-ink'
                  }`}
                >
                  {item.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[8px] ${
                      filter === item.value ? 'bg-white/14' : 'bg-accent/10'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          <label className="border-line/35 bg-canvas/55 focus-within:border-accent flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 transition-colors lg:max-w-xs">
            <MagnifyingGlass className="text-accent" size={17} />
            <span className="sr-only">Müraciətlərdə axtar</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ad, şirkət və ya tədbir"
              className="text-ink placeholder:text-muted/45 min-w-0 flex-1 bg-transparent text-[11px] outline-none"
            />
          </label>
        </div>

        {filteredApplications.length ? (
          <div className="divide-y divide-[rgb(var(--color-line)/0.2)]">
            {filteredApplications.map((application) => {
              const status = statusConfig[application.status]
              return (
                <article
                  key={application.id}
                  className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(250px,1fr)_minmax(220px,0.8fr)_auto] lg:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="from-deep to-accent grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-[10px] font-bold text-white">
                      {application.initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-ink truncate text-xs font-bold">
                          {application.name}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[8px] font-bold ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </div>
                      <p className="text-muted mt-1 truncate text-[9px]">
                        {application.role} · {application.company}
                      </p>
                      <a
                        href={`mailto:${application.email}`}
                        className="text-brand hover:text-accent dark:text-cyan mt-1.5 inline-flex items-center gap-1 text-[9px] font-medium"
                      >
                        <EnvelopeSimple size={12} />
                        {application.email}
                      </a>
                    </div>
                  </div>

                  <div>
                    <p className="text-ink text-[10px] font-semibold">
                      {application.event}
                    </p>
                    <p className="text-muted mt-1 text-[9px]">
                      Göndərilib: {application.submittedAt}
                    </p>
                    <Link
                      to={`/users/${application.userId}`}
                      className="text-brand hover:text-accent dark:text-cyan mt-1.5 inline-flex text-[9px] font-bold transition-colors"
                    >
                      İctimai profilə bax
                    </Link>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    {application.status === 'approved' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTicketCopied(false)
                          setTicketPreview(application)
                        }}
                        className="border-accent/30 bg-accent/8 text-brand hover:bg-accent dark:text-cyan flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-[9px] font-bold transition-colors hover:text-white dark:hover:text-white"
                      >
                        <QrCodeIcon size={14} weight="bold" />
                        QR bilet
                      </button>
                    ) : null}
                    {application.status !== 'declined' ? (
                      <button
                        type="button"
                        onClick={() =>
                          reviewApplication(application.id, 'declined')
                        }
                        className="flex min-h-9 items-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/5 px-3 text-[9px] font-bold text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-300"
                      >
                        <X size={14} weight="bold" />
                        İmtina et
                      </button>
                    ) : null}
                    {application.status !== 'approved' ? (
                      <button
                        type="button"
                        onClick={() =>
                          reviewApplication(application.id, 'approved')
                        }
                        className="bg-deep hover:bg-brand flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-[9px] font-bold text-white transition-colors"
                      >
                        <Check size={14} weight="bold" />
                        Təsdiqlə
                      </button>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <XCircle className="text-muted/35 mx-auto" size={32} />
            <p className="text-ink mt-3 text-sm font-bold">
              Müraciət tapılmadı
            </p>
            <p className="text-muted mt-1 text-[10px]">
              Filtri və ya axtarış sözünü dəyişin.
            </p>
          </div>
        )}
      </div>

      <CompanyModal
        open={Boolean(ticketPreview)}
        onOpenChange={(open) => {
          if (!open) {
            setTicketPreview(null)
            setTicketCopied(false)
          }
        }}
        title="İştirakçı QR bileti"
        description="Giriş zamanı bu kodu supporter panelində skan edərək iştirakçını avtomatik check-in edin."
      >
        {ticketPreview ? (
          <div>
            <div className="relative overflow-hidden rounded-[28px] bg-[#041780] text-white shadow-[0_22px_60px_rgba(4,23,128,0.24)]">
              <div className="pointer-events-none absolute -top-16 -right-14 size-36 rounded-full bg-[#059fd2]/15 blur-2xl" />
              <div className="border-b border-dashed border-white/20 px-5 pt-6 pb-5 text-center sm:px-6">
                <span className="border-cyan/30 bg-cyan/10 text-cyan inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[8px] font-bold tracking-[0.12em] uppercase">
                  <Ticket size={13} weight="fill" />
                  Təsdiqlənmiş iştirakçı
                </span>
                <h3 className="mx-auto mt-4 max-w-[30ch] text-lg leading-tight font-bold tracking-[-0.03em]">
                  {ticketPreview.event}
                </h3>
                <p className="mt-2 text-[9px] font-medium tracking-[0.08em] text-white/45 uppercase">
                  Rəsmi giriş bileti
                </p>
              </div>

              <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,196px)_minmax(0,1fr)] sm:items-center sm:gap-7 sm:p-6">
                <div className="mx-auto rounded-[24px] bg-white p-3 shadow-[0_14px_32px_rgba(0,0,0,0.18)] sm:mx-0">
                  <QrCode
                    value={`temas://check-in/${ticketPreview.ticketId}`}
                    label={`${ticketPreview.name} üçün ${ticketPreview.event} QR bileti`}
                    size={170}
                    className="rounded-xl shadow-none"
                  />
                  <p className="mt-2 text-center text-[8px] font-semibold tracking-[0.1em] text-[#041780]/55 uppercase">
                    Giriş üçün skan edin
                  </p>
                </div>

                <div className="min-w-0 text-center sm:text-left">
                  <p className="text-[8px] font-semibold tracking-[0.14em] text-white/45 uppercase">
                    İştirakçı
                  </p>
                  <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row sm:items-center">
                    <span className="from-accent to-cyan text-deep grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-[10px] font-bold">
                      {ticketPreview.initials}
                    </span>
                    <div className="min-w-0">
                      <h4 className="truncate text-base font-bold">
                        {ticketPreview.name}
                      </h4>
                      <p className="text-cyan mt-1 truncate text-[9px] font-semibold">
                        {ticketPreview.role} · {ticketPreview.company}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.08] px-4 py-3">
                    <p className="text-[8px] font-semibold tracking-[0.14em] text-white/45 uppercase">
                      Ticket ID
                    </p>
                    <p className="text-cyan mt-1 font-mono text-xs font-bold tracking-[0.08em] break-all">
                      {ticketPreview.ticketId}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 px-5 py-3.5 text-[9px] sm:px-6">
                <span className="flex items-center gap-2 text-white/55">
                  <span
                    className={`size-2 rounded-full ${ticketPreview.checkedIn ? 'bg-cyan' : 'bg-white/35'}`}
                  />
                  {ticketPreview.checkedIn
                    ? 'Check-in olunub'
                    : 'Giriş gözləyir'}
                </span>
                <span className="font-semibold tracking-[0.08em] text-white/35 uppercase">
                  Təmas Events
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void copyTicketId(ticketPreview.ticketId)}
              className="border-accent/30 bg-accent/8 text-brand hover:bg-accent dark:text-cyan mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-[#059fd2] focus-visible:ring-offset-2 focus-visible:outline-none dark:hover:text-white"
            >
              {ticketCopied ? (
                <Check size={16} weight="bold" />
              ) : (
                <Copy size={16} weight="bold" />
              )}
              {ticketCopied ? 'Ticket ID köçürüldü' : 'Ticket ID-ni köçür'}
            </button>
          </div>
        ) : null}
      </CompanyModal>
    </section>
  )
}
