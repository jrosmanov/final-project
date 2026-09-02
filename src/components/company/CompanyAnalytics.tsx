import {
  ArrowUpRight,
  ChartBar,
  ChartLineUp,
  DownloadSimple,
  Eye,
  Handshake,
  Scan,
  UsersThree,
} from '@phosphor-icons/react'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const flowData = [
  { time: '09:00', visitors: 34 },
  { time: '10:00', visitors: 72 },
  { time: '11:00', visitors: 91 },
  { time: '12:00', visitors: 68 },
  { time: '13:00', visitors: 45 },
  { time: '14:00', visitors: 82 },
  { time: '15:00', visitors: 96 },
  { time: '16:00', visitors: 76 },
]

const sources = [
  { label: 'LinkedIn', value: 38, color: '#041780' },
  { label: 'Partnyor şəbəkəsi', value: 27, color: '#0038a1' },
  { label: 'E-poçt kampaniyası', value: 21, color: '#059fd2' },
  { label: 'Birbaşa keçid', value: 14, color: '#52d2e3' },
]

const sponsors = [
  { name: 'PASHA Technology', leads: 184, visits: 426, rate: '43.2%' },
  { name: 'Azercell', leads: 156, visits: 389, rate: '40.1%' },
  { name: 'ABB Innovation', leads: 121, visits: 318, rate: '38.1%' },
]

export function CompanyAnalytics() {
  useDocumentTitle('Analitika | Şirkət paneli')

  return (
    <section>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
            1–30 avqust 2026
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Tədbir performansı
          </h2>
          <p className="text-muted mt-2 max-w-[66ch] text-sm leading-6">
            Qeydiyyatın iştiraka çevrilməsini, ziyarətçi axınını və sponsor
            nəticələrini izləyin.
          </p>
        </div>
        <button
          type="button"
          className="border-line/40 bg-surface text-ink hover:border-accent flex min-h-11 w-fit items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors"
        >
          <DownloadSimple size={17} weight="bold" />
          Hesabatı endir
        </button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Qeydiyyat',
            value: '1,284',
            change: '+18.4%',
            icon: UsersThree,
          },
          {
            label: 'Faktiki iştirak',
            value: '1,086',
            change: '84.6%',
            icon: Scan,
          },
          {
            label: 'Sponsor stend ziyarəti',
            value: '3,842',
            change: '+24.1%',
            icon: Eye,
          },
          {
            label: 'Toplanmış lead',
            value: '761',
            change: '+12.8%',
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
                Saatlıq dinamika
              </p>
              <h3 className="text-ink mt-1 text-lg font-bold">
                Ziyarətçi axını
              </h3>
            </div>
            <span className="border-cyan/30 bg-cyan/10 text-brand dark:text-cyan rounded-full border px-3 py-1.5 text-[9px] font-bold">
              Pik: 15:00
            </span>
          </div>

          <div
            className="mt-8 flex h-64 items-end gap-2 sm:gap-3"
            aria-label="Saatlıq ziyarətçi axını qrafiki"
          >
            {flowData.map((item) => (
              <div
                key={item.time}
                className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              >
                <div className="relative flex flex-1 items-end justify-center">
                  <span className="text-brand dark:text-cyan absolute -top-1 hidden -translate-y-full text-[8px] font-bold group-hover:block">
                    {item.visitors}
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
                Kanal analizi
              </p>
              <h3 className="text-ink mt-1 text-lg font-bold">
                Qeydiyyat mənbələri
              </h3>
            </div>
            <ChartLineUp className="text-accent" size={24} weight="duotone" />
          </div>

          <div className="company-donut mx-auto mt-7 grid size-40 place-items-center rounded-full">
            <div className="bg-surface grid size-24 place-items-center rounded-full shadow-[0_0_0_1px_rgba(5,159,210,0.12)]">
              <span className="text-center">
                <span className="text-ink block text-xl font-bold">1,284</span>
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
                <span className="text-ink font-bold">{source.value}%</span>
              </div>
            ))}
          </div>
        </article>
      </div>

      <article className="border-line/30 bg-surface mt-6 overflow-hidden rounded-3xl border shadow-[0_18px_55px_rgba(4,23,128,0.06)]">
        <div className="border-line/25 flex items-center justify-between border-b p-5 sm:p-6">
          <div>
            <p className="text-accent text-[9px] font-bold tracking-[0.12em] uppercase">
              Tərəfdaş nəticələri
            </p>
            <h3 className="text-ink mt-1 text-lg font-bold">
              Sponsor hesabatı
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
                <th className="px-5 py-4 sm:px-6">Sponsor</th>
                <th className="px-5 py-4">Stend ziyarəti</th>
                <th className="px-5 py-4">Toplanan lead</th>
                <th className="px-5 py-4 sm:px-6">Konversiya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--color-line)/0.2)]">
              {sponsors.map((sponsor) => (
                <tr key={sponsor.name} className="text-[10px]">
                  <td className="text-ink px-5 py-4 font-bold sm:px-6">
                    {sponsor.name}
                  </td>
                  <td className="text-muted px-5 py-4">{sponsor.visits}</td>
                  <td className="text-muted px-5 py-4">{sponsor.leads}</td>
                  <td className="px-5 py-4 sm:px-6">
                    <span className="border-cyan/35 bg-cyan/10 text-brand dark:text-cyan rounded-full border px-2.5 py-1 font-bold">
                      {sponsor.rate}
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
