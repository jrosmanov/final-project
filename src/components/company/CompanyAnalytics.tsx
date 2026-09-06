import {
  ArrowUpRight,
  ChartBar,
  ChartLineUp,
  Eye,
  Handshake,
  Scan,
  UsersThree,
} from '@phosphor-icons/react'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'

export function CompanyAnalytics() {
  useDocumentTitle('Analitika | Şirkət paneli')
  const { analytics } = useCompanyPortal()
  const total = analytics?.totalRegistrations ?? 0
  const maxRegistered = Math.max(
    1,
    ...(analytics?.perEvent.map((event) => event.registered) ?? [1]),
  )
  const flowData = (analytics?.perEvent ?? []).map((event) => ({
    time: event.title,
    visitors: Math.max(4, (event.registered / maxRegistered) * 100),
    count: event.registered,
  }))
  const sources = [
    { label: 'Təsdiqlənib', value: analytics?.approved ?? 0, color: '#041780' },
    { label: 'Gözləyir', value: analytics?.pending ?? 0, color: '#059fd2' },
    { label: 'Check-in', value: analytics?.checkedIn ?? 0, color: '#52d2e3' },
  ]
  const eventResults = (analytics?.perEvent ?? []).map((event) => ({
    name: event.title,
    leads: event.registered,
    visits: event.capacity,
    rate: event.capacity
      ? `${((event.registered / event.capacity) * 100).toFixed(1)}%`
      : '0%',
  }))

  return (
    <section>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
            Canlı backend məlumatları
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Tədbir performansı
          </h2>
          <p className="text-muted mt-2 max-w-[66ch] text-sm leading-6">
            Qeydiyyat, faktiki iştirak, tutum və gəlir göstəricilərini izləyin.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Qeydiyyat',
            value: String(total),
            change: `${analytics?.pending ?? 0} gözləyir`,
            icon: UsersThree,
          },
          {
            label: 'Faktiki iştirak',
            value: String(analytics?.checkedIn ?? 0),
            change: total
              ? `${(((analytics?.checkedIn ?? 0) / total) * 100).toFixed(1)}%`
              : '0%',
            icon: Scan,
          },
          {
            label: 'Ümumi tutum',
            value: String(analytics?.capacity ?? 0),
            change: `${analytics?.liveEvents ?? 0} canlı tədbir`,
            icon: Eye,
          },
          {
            label: 'Gəlir',
            value: `₼${(analytics?.revenue ?? 0).toLocaleString('az')}`,
            change: `₼${(analytics?.commission ?? 0)} komissiya`,
            icon: Handshake,
          },
        ].map(({ label, value, change, icon: Icon }) => (
          <article
            key={label}
            className="border-line/30 bg-surface rounded-2xl border p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
                <Icon size={20} weight="duotone" />
              </span>
              <span className="text-brand dark:text-cyan flex items-center gap-1 text-[9px] font-bold">
                <ArrowUpRight size={12} weight="bold" />
                {change}
              </span>
            </div>
            <p className="text-ink mt-5 text-2xl font-bold tracking-[-0.04em]">
              {value}
            </p>
            <p className="text-muted mt-1 text-[9px]">{label}</p>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]">
        <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-accent text-[9px] font-bold tracking-[0.12em] uppercase">
                Tədbirlər üzrə dinamika
              </p>
              <h3 className="text-ink mt-1 text-lg font-bold">
                Qeydiyyat sayı
              </h3>
            </div>
            <span className="border-cyan/30 bg-cyan/10 text-brand dark:text-cyan rounded-full border px-3 py-1.5 text-[9px] font-bold">
              {analytics?.perEvent.length ?? 0} tədbir
            </span>
          </div>

          <div
            className="mt-8 flex h-64 items-end gap-2 sm:gap-3"
            aria-label="Tədbirlər üzrə qeydiyyat qrafiki"
          >
            {flowData.map((item) => (
              <div
                key={item.time}
                className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              >
                <div className="relative flex flex-1 items-end justify-center">
                  <span className="text-brand dark:text-cyan absolute -top-1 hidden -translate-y-full text-[8px] font-bold group-hover:block">
                    {item.count}
                  </span>
                  <div
                    className="from-brand to-cyan hover:from-accent w-full max-w-10 rounded-t-lg bg-gradient-to-t transition-[filter,transform] hover:-translate-y-1 hover:brightness-110"
                    style={{ height: `${item.visitors}%` }}
                  />
                </div>
                <span className="text-muted mt-2 truncate text-center text-[8px] font-medium">
                  {item.time}
                </span>
              </div>
            ))}
          </div>
        </article>

        <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)] sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-accent text-[9px] font-bold tracking-[0.12em] uppercase">
                Status analizi
              </p>
              <h3 className="text-ink mt-1 text-lg font-bold">
                Qeydiyyat vəziyyəti
              </h3>
            </div>
            <ChartLineUp className="text-accent" size={24} weight="duotone" />
          </div>

          <div className="company-donut mx-auto mt-7 grid size-40 place-items-center rounded-full">
            <div className="bg-surface grid size-24 place-items-center rounded-full shadow-[0_0_0_1px_rgba(5,159,210,0.12)]">
              <span className="text-center">
                <span className="text-ink block text-xl font-bold">{total}</span>
                <span className="text-muted block text-[8px]">qeydiyyat</span>
              </span>
            </div>
          </div>

          <div className="mt-7 space-y-3">
            {sources.map((source) => (
              <div
                key={source.label}
                className="flex items-center gap-2 text-[9px]"
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: source.color }}
                />
                <span className="text-muted flex-1">{source.label}</span>
                <span className="text-ink font-bold">{source.value}</span>
              </div>
            ))}
          </div>
        </article>
      </div>

      <article className="border-line/30 bg-surface mt-6 overflow-hidden rounded-3xl border shadow-[0_18px_55px_rgba(4,23,128,0.06)]">
        <div className="border-line/25 flex items-center justify-between border-b p-5 sm:p-6">
          <div>
            <p className="text-accent text-[9px] font-bold tracking-[0.12em] uppercase">
              Tədbir nəticələri
            </p>
            <h3 className="text-ink mt-1 text-lg font-bold">
              Tutum və qeydiyyat
            </h3>
          </div>
          <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
            <ChartBar size={20} weight="duotone" />
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="text-muted text-[9px] font-bold tracking-[0.1em] uppercase">
                <th className="px-5 py-4 sm:px-6">Tədbir</th>
                <th className="px-5 py-4">Tutum</th>
                <th className="px-5 py-4">Qeydiyyat</th>
                <th className="px-5 py-4 sm:px-6">Dolma faizi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--color-line)/0.2)]">
              {eventResults.map((result) => (
                <tr key={result.name} className="text-[10px]">
                  <td className="text-ink px-5 py-4 font-bold sm:px-6">
                    {result.name}
                  </td>
                  <td className="text-muted px-5 py-4">{result.visits}</td>
                  <td className="text-muted px-5 py-4">{result.leads}</td>
                  <td className="px-5 py-4 sm:px-6">
                    <span className="border-cyan/35 bg-cyan/10 text-brand dark:text-cyan rounded-full border px-2.5 py-1 font-bold">
                      {result.rate}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  )
}
