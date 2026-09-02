import {
  Check,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  Scan,
  SignOut,
  Ticket,
  UsersThree,
} from '@phosphor-icons/react'
import { useDeferredValue, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import {
  SimulatedQrScanner,
  type ScanResultStatus,
} from '@/components/supporter/SimulatedQrScanner'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePlatformSettings } from '@/hooks/usePlatformSettings'

export function SupporterDashboardPage() {
  const { modules } = usePlatformSettings()
  const {
    applications,
    supporterSession,
    supporterLogout,
    checkInAttendee,
    checkInByTicket,
  } = useCompanyPortal()
  const [query, setQuery] = useState('')
  const [manualStatus, setManualStatus] = useState('')
  const deferredQuery = useDeferredValue(
    query.trim().toLocaleLowerCase('az-AZ'),
  )
  const navigate = useNavigate()
  useDocumentTitle('Check-in paneli | eBilet Store')

  const approvedAttendees = applications.filter(
    (application) => application.status === 'approved',
  )
  const filteredAttendees = approvedAttendees.filter((attendee) =>
    `${attendee.name} ${attendee.role} ${attendee.ticketId}`
      .toLocaleLowerCase('az-AZ')
      .includes(deferredQuery),
  )
  const checkedInCount = approvedAttendees.filter(
    (attendee) => attendee.checkedIn,
  ).length

  async function handleManualCheckIn(id: string, name: string) {
    const status = await checkInAttendee(id)
    setManualStatus(
      status === 'success'
        ? `${name} üçün check-in tamamlandı.`
        : status === 'already'
          ? `${name} artıq check-in olunub.`
          : 'İştirakçı təsdiqlənmiş siyahıda deyil.',
    )
  }

  function handleQrScan(ticketId: string): Promise<ScanResultStatus> {
    return checkInByTicket(ticketId)
  }

  function handleLogout() {
    supporterLogout()
    void navigate('/supporter/login', { replace: true })
  }

  return (
    <main className="supporter-dashboard bg-canvas text-ink min-h-[100dvh] overflow-x-hidden">
      <header className="bg-deep sticky top-0 z-20 text-white shadow-[0_12px_36px_rgba(4,23,128,0.22)]">
        <div className="mx-auto flex min-h-20 max-w-[1500px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo className="w-[135px] sm:w-[150px]" />
            <span className="border-cyan/30 bg-cyan/10 text-cyan hidden rounded-full border px-2.5 py-1 text-[8px] font-bold tracking-[0.12em] uppercase sm:inline-flex">
              Gate console
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="flex size-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white transition-colors hover:bg-white/15 sm:w-auto sm:px-3"
              aria-label="Dəstəkçi hesabından çıx"
            >
              <SignOut size={17} weight="bold" />
              <span className="ml-2 hidden text-[9px] font-bold sm:inline">
                Çıxış
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-accent flex items-center gap-2 text-[9px] font-bold tracking-[0.14em] uppercase">
              <span className="bg-cyan size-1.5 animate-pulse rounded-full motion-reduce:animate-none" />
              AI Builders Weekend · Giriş aktivdir
            </p>
            <h1 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
              Check-in idarəetməsi
            </h1>
            <p className="text-muted mt-2 text-sm">
              Növbədə: {supporterSession?.name} · Əsas giriş
            </p>
          </div>
          <div className="border-cyan/35 bg-cyan/10 text-brand dark:text-cyan flex w-fit items-center gap-2 rounded-2xl border px-4 py-3">
            <Scan size={20} weight="duotone" />
            <span>
              <span className="block text-sm font-bold">{checkedInCount}</span>
              <span className="block text-[8px]">check-in tamamlanıb</span>
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.55fr)] xl:items-start">
          <section className="border-line/30 bg-surface overflow-hidden rounded-3xl border shadow-[0_18px_55px_rgba(4,23,128,0.07)]">
            <div className="border-line/25 flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <p className="text-accent text-[9px] font-bold tracking-[0.12em] uppercase">
                  Təsdiqlənmiş siyahı
                </p>
                <h2 className="text-ink mt-1 text-base font-bold">
                  İştirakçılar ({approvedAttendees.length})
                </h2>
              </div>
              <label className="border-line/35 bg-canvas/55 focus-within:border-accent flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 sm:max-w-xs">
                <MagnifyingGlass className="text-accent" size={17} />
                <span className="sr-only">İştirakçı axtar</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Ad, rol və ya bilet ID"
                  className="text-ink placeholder:text-muted/45 min-w-0 flex-1 bg-transparent text-[10px] outline-none"
                />
              </label>
            </div>

            {manualStatus ? (
              <div
                className="border-cyan/35 bg-cyan/9 text-brand dark:text-cyan mx-4 mt-4 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-[10px] font-semibold sm:mx-5"
                role="status"
              >
                <CheckCircle size={17} weight="fill" /> {manualStatus}
              </div>
            ) : null}

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[650px] border-collapse text-left">
                <thead>
                  <tr className="text-muted text-[8px] font-bold tracking-[0.1em] uppercase">
                    <th className="px-5 py-4">İştirakçı</th>
                    <th className="px-4 py-4">Bilet ID</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Əməliyyat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgb(var(--color-line)/0.2)]">
                  {filteredAttendees.map((attendee) => (
                    <tr key={attendee.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="bg-deep grid size-9 place-items-center rounded-xl text-[9px] font-bold text-white">
                            {attendee.initials}
                          </span>
                          <span>
                            <span className="text-ink block text-[10px] font-bold">
                              {attendee.name}
                            </span>
                            <span className="text-muted mt-0.5 block text-[8px]">
                              {attendee.role} · {attendee.company}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono text-[9px] font-bold">
                        {attendee.ticketId}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8px] font-bold ${
                            attendee.checkedIn
                              ? 'border-cyan/40 bg-cyan/12 text-brand dark:text-cyan'
                              : 'border-line/35 bg-canvas/55 text-muted'
                          }`}
                        >
                          {attendee.checkedIn ? (
                            <CheckCircle size={12} weight="fill" />
                          ) : (
                            <Clock size={12} weight="fill" />
                          )}
                          {attendee.checkedIn ? 'Gəlib' : 'Gəlməyib'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            handleManualCheckIn(attendee.id, attendee.name)
                          }
                          disabled={attendee.checkedIn}
                          className="bg-deep hover:bg-brand disabled:bg-cyan/15 disabled:text-brand dark:disabled:text-cyan inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-[8px] font-bold text-white transition-colors"
                        >
                          <Check size={13} weight="bold" />
                          {attendee.checkedIn
                            ? 'Check-in olunub'
                            : 'Manual check-in'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[rgb(var(--color-line)/0.2)] md:hidden">
              {filteredAttendees.map((attendee) => (
                <article key={attendee.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="bg-deep grid size-10 shrink-0 place-items-center rounded-xl text-[9px] font-bold text-white">
                      {attendee.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-ink text-[11px] font-bold">
                        {attendee.name}
                      </h3>
                      <p className="text-muted mt-1 text-[8px]">
                        {attendee.role} · {attendee.company}
                      </p>
                      <p className="text-brand dark:text-cyan mt-2 flex items-center gap-1 font-mono text-[8px] font-bold">
                        <Ticket size={12} /> {attendee.ticketId}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-1 text-[8px] font-bold ${
                        attendee.checkedIn
                          ? 'border-cyan/40 bg-cyan/12 text-brand dark:text-cyan'
                          : 'border-line/35 text-muted'
                      }`}
                    >
                      {attendee.checkedIn ? 'Gəlib' : 'Gəlməyib'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleManualCheckIn(attendee.id, attendee.name)
                    }
                    disabled={attendee.checkedIn}
                    className="bg-deep disabled:bg-cyan/15 disabled:text-brand dark:disabled:text-cyan mt-3 min-h-10 w-full rounded-xl px-3 text-[9px] font-bold text-white"
                  >
                    {attendee.checkedIn ? 'Check-in olunub' : 'Manual check-in'}
                  </button>
                </article>
              ))}
            </div>

            {filteredAttendees.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <UsersThree className="text-muted/35 mx-auto" size={30} />
                <p className="text-ink mt-3 text-sm font-bold">
                  İştirakçı tapılmadı
                </p>
              </div>
            ) : null}
          </section>

          {modules.qrScanner ? (
            <SimulatedQrScanner
              ticketOptions={approvedAttendees.map((attendee) => ({
                ticketId: attendee.ticketId,
                name: attendee.name,
              }))}
              onScan={handleQrScan}
            />
          ) : (
            <section className="border-line/30 bg-surface grid min-h-72 place-items-center rounded-3xl border p-6 text-center">
              <div>
                <Scan className="text-muted/35 mx-auto" size={36} />
                <h2 className="text-ink mt-4 text-base font-bold">
                  QR skaneri dayandırılıb
                </h2>
                <p className="text-muted mx-auto mt-2 max-w-xs text-xs leading-5">
                  Modul platform administratoru tərəfindən müvəqqəti söndürülüb.
                  Manual check-in işləməyə davam edir.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  )
}
