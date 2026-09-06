import {
  ArrowRight,
  CalendarCheck,
  ChartLineUp,
  CheckCircle,
  Clock,
  MapPin,
  Pulse,
  Scan,
  Ticket,
  TrendUp,
  UsersThree,
  type Icon,
} from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useBasePath } from '@/hooks/useBasePath'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

interface MetricCardProps {
  label: string
  value: string
  detail: string
  icon: Icon
  tone: 'deep' | 'accent' | 'cyan' | 'brand'
}

const toneStyles = {
  deep: 'bg-deep text-white',
  accent: 'bg-accent text-white',
  cyan: 'bg-cyan text-deep',
  brand: 'bg-brand text-white',
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: MetricCardProps) {
  return (
    <article className="border-line/30 bg-surface group hover:border-accent/55 overflow-hidden rounded-2xl border p-4 shadow-[0_14px_40px_rgba(4,23,128,0.055)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_20px_50px_rgba(4,23,128,0.1)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid size-10 place-items-center rounded-xl ${toneStyles[tone]}`}
        >
          <Icon size={20} weight="duotone" />
        </span>
        <span className="border-cyan/30 bg-cyan/9 text-brand flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold">
          <TrendUp size={12} weight="bold" />
          {detail}
        </span>
      </div>
      <p className="text-ink mt-5 text-2xl font-bold tracking-[-0.05em] sm:text-3xl">
        {value}
      </p>
      <p className="text-muted mt-1 text-[10px] font-medium">{label}</p>
    </article>
  )
}

export function CompanyOverview() {
  const { events, applications, supporters, session } = useCompanyPortal()
  const base = useBasePath()
  useDocumentTitle('Şirkət paneli | eBilet Store')

  const liveEvent = events.find((event) => event.status === 'live') ?? events[0]
  const totalRegistered = events.reduce(
    (total, event) => total + event.registered,
    0,
  )
  const pendingApplications = applications.filter(
    (application) => application.status === 'pending',
  ).length
  const approvedApplications = applications.filter(
    (application) => application.status === 'approved',
  )
  const checkedInApplications = approvedApplications.filter(
    (application) => application.checkedIn,
  ).length
  const attendancePercent = approvedApplications.length
    ? Math.round((checkedInApplications / approvedApplications.length) * 100)
    : 0
  const capacityPercent = liveEvent?.capacity
    ? Math.round((liveEvent.registered / liveEvent.capacity) * 100)
    : 0
  const unusedSupporters = supporters.filter(
    (supporter) => supporter.status === 'unused',
  ).length
  const draftEvents = events.filter((event) => event.status === 'draft').length
  const operationItems = [
    pendingApplications
      ? [`${pendingApplications} müraciəti nəzərdən keçir`, 'Təsdiq gözləyir']
      : null,
    unusedSupporters
      ? [`${unusedSupporters} dəstəkçi hesabını aktivləşdir`, 'Hələ istifadə edilməyib']
      : null,
    draftEvents
      ? [`${draftEvents} qaralama tədbiri tamamla`, 'Dərcə hazır deyil']
      : null,
  ].filter((item): item is string[] => Boolean(item))
  const eventDate = liveEvent
    ? new Intl.DateTimeFormat('az-AZ', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${liveEvent.date}T12:00:00`))
    : ''

  return (
    <section>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-accent flex items-center gap-2 text-[10px] font-bold tracking-[0.14em] uppercase">
            <Pulse size={16} weight="fill" />
            Canlı əməliyyat icmalı
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Xoş gəldiniz, {session?.name.split(' ')[0]}
          </h2>
          <p className="text-muted mt-2 max-w-[62ch] text-sm leading-6">
            Tədbirlərinizin bu günkü ritmi və komandanızın növbəti işləri bir
            baxışda.
          </p>
        </div>
        <Link
          to={`${base}/events`}
          className="bg-deep hover:bg-brand inline-flex min-h-11 w-fit items-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-[background-color,transform] hover:-translate-y-0.5"
        >
          Tədbirləri idarə et
          <ArrowRight size={16} weight="bold" />
        </Link>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Ümumi qeydiyyat"
          value={totalRegistered.toLocaleString('az-AZ')}
          detail={`${events.length} tədbirdə`}
          icon={Ticket}
          tone="deep"
        />
        <MetricCard
          label="Gözləyən müraciət"
          value={String(pendingApplications)}
          detail={`${applications.length} ümumi`}
          icon={UsersThree}
          tone="accent"
        />
        <MetricCard
          label="Aktiv check-in heyəti"
          value={String(
            supporters.filter((item) => item.status === 'active').length,
          )}
          detail={`${supporters.length} hesabdan`}
          icon={Scan}
          tone="cyan"
        />
        <MetricCard
          label="Orta iştirak göstəricisi"
          value={`${attendancePercent}%`}
          detail={`${checkedInApplications}/${approvedApplications.length} check-in`}
          icon={ChartLineUp}
          tone="brand"
        />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
        <article className="company-live-rail relative overflow-hidden rounded-3xl bg-[#041780] p-5 text-white shadow-[0_24px_70px_rgba(4,23,128,0.22)] sm:p-7">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="border-cyan/25 bg-cyan/10 text-cyan inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-bold tracking-[0.13em] uppercase">
                <span className="bg-cyan size-1.5 animate-pulse rounded-full motion-reduce:animate-none" />
                Aktiv tədbir
              </span>
              <span className="text-[10px] font-semibold text-white/48">
                {eventDate}
              </span>
            </div>

            <h3 className="mt-6 text-2xl font-bold tracking-[-0.045em] sm:text-3xl">
              {liveEvent?.title ?? 'Aktiv tədbir yoxdur'}
            </h3>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[10px] text-white/58">
              <span className="flex items-center gap-1.5">
                <MapPin className="text-cyan" size={15} weight="fill" />
                {liveEvent?.venue ?? 'Məkan təyin edilməyib'}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="text-cyan" size={15} weight="fill" />
                {liveEvent?.startTime
                  ? `Başlama vaxtı ${liveEvent.startTime}`
                  : 'Başlama vaxtı təyin edilməyib'}
              </span>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.12em] text-white/42 uppercase">
                      Tutum istifadəsi
                    </p>
                    <p className="mt-1 text-xl font-bold">
                      {liveEvent?.registered ?? 0}
                      <span className="text-sm font-medium text-white/42">
                        {' '}
                        / {liveEvent?.capacity ?? 0}
                      </span>
                    </p>
                  </div>
                  <span className="text-cyan text-2xl font-bold tracking-[-0.04em]">
                    {capacityPercent}%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="from-accent to-cyan h-full rounded-full bg-gradient-to-r"
                    style={{ width: `${capacityPercent}%` }}
                  />
                </div>
              </div>
              <Link
                to={`${base}/attendees`}
                className="text-deep inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-bold transition-transform hover:-translate-y-0.5"
              >
                Müraciətlərə bax
                <ArrowRight size={16} weight="bold" />
              </Link>
            </div>
          </div>
        </article>

        <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.07)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-accent text-[9px] font-bold tracking-[0.13em] uppercase">
                Bugünkü fokus
              </p>
              <h3 className="text-ink mt-1 text-lg font-bold">
                Əməliyyat siyahısı
              </h3>
            </div>
            <span className="bg-accent/10 text-brand grid size-10 place-items-center rounded-xl">
              <CalendarCheck size={20} weight="duotone" />
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {operationItems.map(([title, detail]) => (
              <div
                key={String(title)}
                className="border-line/25 bg-canvas/55 flex items-start gap-3 rounded-2xl border p-3.5"
              >
                <CheckCircle
                  className="text-muted/35"
                  size={19}
                  weight="regular"
                />
                <div>
                  <p className="text-ink text-[11px] font-semibold">{title}</p>
                  <p className="text-muted mt-1 text-[9px]">{detail}</p>
                </div>
              </div>
            ))}
            {operationItems.length === 0 ? (
              <div className="border-line/25 bg-canvas/55 rounded-2xl border p-4 text-center">
                <CheckCircle className="text-accent mx-auto" size={22} weight="fill" />
                <p className="text-ink mt-2 text-[11px] font-semibold">
                  Təcili əməliyyat yoxdur
                </p>
              </div>
            ) : null}
          </div>
        </article>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <article className="border-line/30 bg-surface rounded-3xl border p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-ink text-base font-bold">Son müraciətlər</h3>
            <Link
              to={`${base}/attendees`}
              className="text-brand hover:text-accent text-[10px] font-bold transition-colors"
            >
              Hamısına bax
            </Link>
          </div>
          <div className="mt-4 divide-y divide-[rgb(var(--color-line)/0.2)]">
            {applications.slice(0, 3).map((application) => (
              <div
                key={application.id}
                className="flex items-center gap-3 py-3"
              >
                <span className="bg-deep grid size-9 shrink-0 place-items-center rounded-xl text-[9px] font-bold text-white">
                  {application.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-ink block truncate text-[11px] font-semibold">
                    {application.name}
                  </span>
                  <span className="text-muted mt-0.5 block truncate text-[9px]">
                    {application.company} · {application.event}
                  </span>
                </span>
                <span
                  className={`rounded-full px-2 py-1 text-[8px] font-bold ${
                    application.status === 'pending'
                      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-300'
                      : application.status === 'approved'
                        ? 'bg-cyan/16 text-brand dark:text-cyan'
                        : 'bg-red-500/10 text-red-600 dark:text-red-300'
                  }`}
                >
                  {application.status === 'pending'
                    ? 'Gözləyir'
                    : application.status === 'approved'
                      ? 'Təsdiqlənib'
                      : 'İmtina'}
                </span>
              </div>
            ))}
          </div>
        </article>

        <article className="border-line/30 bg-surface rounded-3xl border p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-ink text-base font-bold">Yaxın tədbirlər</h3>
            <Link
              to={`${base}/events`}
              className="text-brand hover:text-accent text-[10px] font-bold transition-colors"
            >
              Təqvimə bax
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {events.slice(0, 3).map((event) => (
              <div
                key={event.id}
                className="border-line/25 bg-canvas/50 flex items-center gap-3 rounded-2xl border p-3"
              >
                <span className="border-accent/25 bg-accent/8 text-brand grid size-11 shrink-0 place-items-center rounded-xl border text-center">
                  <span className="text-[8px] leading-none font-bold uppercase">
                    {new Intl.DateTimeFormat('az-AZ', {
                      month: 'short',
                    }).format(new Date(`${event.date}T12:00:00`))}
                  </span>
                  <span className="text-sm leading-none font-bold">
                    {new Date(`${event.date}T12:00:00`).getDate()}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-ink block truncate text-[11px] font-semibold">
                    {event.title}
                  </span>
                  <span className="text-muted mt-1 flex items-center gap-1 text-[9px]">
                    <MapPin size={11} weight="fill" />
                    {event.venue}
                  </span>
                </span>
                <span className="text-muted text-[9px] font-semibold">
                  {event.registered}/{event.capacity}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  )
}
