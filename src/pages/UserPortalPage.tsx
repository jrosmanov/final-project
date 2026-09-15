import {
  Bell,
  CheckCircle,
  FloppyDisk,
  ShieldCheck,
  UserCircle,
} from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { MyStandPanel } from '@/components/portal/MyStandPanel'
import { MeetingsPanel } from '@/components/portal/MeetingsPanel'
import { MyEventsPanel } from '@/components/portal/MyEventsPanel'
import { NetworkingBadge } from '@/components/portal/NetworkingBadge'
import { NotificationsPanel } from '@/components/portal/NotificationsPanel'
import { OverviewPanel } from '@/components/portal/OverviewPanel'
import { PortalSidebar } from '@/components/portal/PortalSidebar'
import { StandsDirectoryPanel } from '@/components/portal/StandsDirectoryPanel'
import { PortalProvider } from '@/context/PortalProvider'
import { useBasePath } from '@/hooks/useBasePath'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePortal } from '@/hooks/usePortal'
import { useAuth } from '@/hooks/useAuth'
import { ApiError, meApi } from '@/services/api'
import { professionalRoles } from '@/data/professionalRoles'
import { FULL_NAME_MAX_LENGTH } from '@/utils/constants'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'

const EventsPage = lazy(() =>
  import('@/pages/EventsPage').then((module) => ({
    default: module.EventsPage,
  })),
)

const EventDetailPage = lazy(() =>
  import('@/pages/EventDetailPage').then((module) => ({
    default: module.EventDetailPage,
  })),
)

const viewTitles = {
  overview: 'İcmal',
  catalog: 'Tədbirlər',
  'my-events': 'Tədbirlərim',
  stands: 'Tədbir stendləri',
  notifications: 'Bildirişlər',
  settings: 'Profil ayarları',
  badge: 'Networking Badge',
  directory: 'Stendim',
  meetings: 'Görüşlər və sorğular',
} as const

function PortalContent() {
  const { role, activeView, unreadNotificationCount } = usePortal()
  const { account } = useAuth()
  const base = useBasePath()
  const reduceMotion = useReducedMotion()
  const { pathname } = useLocation()
  const user = account?.type === 'user' ? account : null

  return (
    <div className="portal-shell bg-canvas text-ink min-h-[100dvh] overflow-x-hidden">
      <PortalSidebar />
      <main className="min-w-0 pt-18 lg:pt-0 lg:pl-[282px]">
        <header className="border-line/30 bg-canvas/78 sticky top-18 z-10 border-b backdrop-blur-2xl lg:top-0">
          <div className="mx-auto flex min-h-20 max-w-[1540px] flex-col gap-3 px-4 py-3 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8 xl:px-10">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-muted text-[11px] font-medium">
                  İstifadəçi kabineti
                </p>
                <h2 className="text-ink text-lg font-semibold tracking-[-0.02em]">
                  {viewTitles[activeView]}
                </h2>
              </div>
              <Link
                to={`${base}/notifications`}
                className="border-line/45 bg-surface text-muted hover:border-accent hover:text-ink relative grid size-10 place-items-center rounded-xl border transition-colors md:hidden"
                aria-label="Bildirişlər"
              >
                <Bell size={19} />
                {unreadNotificationCount > 0 ? (
                  <span className="bg-accent absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full px-1 text-[9px] font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                ) : null}
              </Link>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <span className="border-line/45 bg-surface text-brand portal-accent-text hidden min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-semibold sm:inline-flex">
                <ShieldCheck size={16} weight="fill" />
                {role === 'participant' ? 'İştirakçı' : 'Qonaq'}
              </span>
              <Link
                to={`${base}/notifications`}
                className="border-line/45 bg-surface text-muted hover:border-accent hover:text-ink relative hidden size-11 place-items-center rounded-xl border transition-colors md:grid"
                aria-label="Bildirişlər"
              >
                <Bell size={20} />
                {unreadNotificationCount > 0 ? (
                  <span className="bg-accent absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full px-1 text-[9px] font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                ) : null}
              </Link>
              <div className="border-line/35 bg-surface hidden items-center gap-2 rounded-xl border px-2.5 py-2 sm:flex">
                <span className="from-brand to-accent grid size-8 place-items-center rounded-lg bg-gradient-to-br text-[10px] font-bold text-white">
                  {user?.initials ?? ''}
                </span>
                <span className="hidden xl:block">
                  <span className="text-ink block text-xs font-semibold">
                    {user?.name ?? ''}
                  </span>
                  <span className="text-muted block text-[10px]">
                    {role === 'participant' ? 'İştirakçı' : 'Qonaq'}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1540px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 xl:px-10 xl:py-9">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${role}-${pathname}`}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
            >
              <Suspense fallback={<PanelFallback />}>
                <DashboardRoutes />
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}

function PanelFallback() {
  return (
    <div
      className="border-line/35 bg-surface/72 grid min-h-72 place-items-center rounded-3xl border"
      aria-busy="true"
    >
      <span className="text-brand portal-accent-text text-sm font-semibold">
        Bölmə hazırlanır
      </span>
    </div>
  )
}

function DashboardRoutes() {
  const base = useBasePath()

  return (
    <Routes>
      <Route index element={<OverviewPanel />} />
      <Route path="events" element={<EventsPage />} />
      <Route path="events/:id" element={<EventDetailPage />} />
      <Route path="my-events" element={<MyEventsPanel />} />
      <Route path="stands" element={<StandsDirectoryPanel />} />
      <Route path="notifications" element={<NotificationsPanel />} />
      <Route path="profile" element={<ProfileSettingsPanel />} />
      <Route path="networking-badge" element={<NetworkingBadge />} />
      <Route
        path="my-stand"
        element={
          <ParticipantOnly>
            <MyStandPanel />
          </ParticipantOnly>
        }
      />
      <Route
        path="attendees"
        element={<Navigate to={`${base}/my-stand`} replace />}
      />
      <Route
        path="meetings"
        element={
          <ParticipantOnly>
            <MeetingsPanel />
          </ParticipantOnly>
        }
      />
      <Route path="*" element={<Navigate to={base} replace />} />
    </Routes>
  )
}

function ParticipantOnly({ children }: { children: ReactNode }) {
  const { role } = usePortal()
  const base = useBasePath()

  return role === 'participant' ? children : <Navigate to={base} replace />
}

function ProfileSettingsPanel() {
  const { account, refresh } = useAuth()
  const user = account?.type === 'user' ? account : null
  const userId = user?.id
  const [profileEmail, setProfileEmail] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setProfileEmail('')
    if (!userId) return

    const controller = new AbortController()
    void meApi
      .profile(controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted) {
          setProfileEmail(profile.email)
        }
      })
      .catch((caught) => {
        if ((caught as Error)?.name !== 'AbortError') {
          setProfileEmail('')
        }
      })

    return () => controller.abort()
  }, [userId])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setSaved(false)
    setError('')
    const data = new FormData(event.currentTarget)
    const value = (name: string) => {
      const field = data.get(name)
      return typeof field === 'string' ? field.trim() : ''
    }
    if (value('name').length > FULL_NAME_MAX_LENGTH) {
      setError('Ad və soyad ən çox 40 simvol ola bilər.')
      return
    }
    setPending(true)
    try {
      await meApi.updateProfile({
        name: value('name'),
        location: value('location'),
        role: value('role'),
        bio: value('bio'),
      })
      await refresh()
      setSaved(true)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Profil məlumatlarını saxlamaq mümkün olmadı.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section>
      <div>
        <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
          <UserCircle size={17} weight="fill" />
          Hesab məlumatları
        </p>
        <h1 className="text-ink mt-1 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Profil ayarları
        </h1>
        <p className="text-muted mt-2 max-w-[62ch] text-sm leading-6">
          Şəxsi məlumatlarınızı və iştirakçılara görünən profilinizi yeniləyin.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-line/35 bg-surface/76 mt-6 max-w-4xl rounded-3xl border p-5 shadow-[0_20px_55px_rgba(122,58,208,0.075)] backdrop-blur-xl sm:p-7"
      >
        <div className="border-line/30 flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-center">
          <span className="from-brand to-accent grid size-16 place-items-center rounded-2xl bg-gradient-to-br text-lg font-bold text-white">
            {user?.initials ?? ''}
          </span>
          <div>
            <h2 className="text-ink text-lg font-semibold">{user?.name}</h2>
            <p className="text-muted mt-1 text-xs">{user?.username}</p>
          </div>
          <button
            type="button"
            className="border-line/50 text-muted hover:border-accent hover:text-ink min-h-10 rounded-xl border px-4 text-xs font-semibold transition-colors sm:ml-auto"
          >
            Profil şəklini dəyiş
          </button>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label>
            <span className="text-ink mb-2 block text-sm font-semibold">
              Ad və soyad
            </span>
            <input
              name="name"
              defaultValue={user?.name}
              maxLength={FULL_NAME_MAX_LENGTH}
              className="portal-input"
              required
            />
          </label>
          <label>
            <span className="text-ink mb-2 block text-sm font-semibold">
              E-poçt
            </span>
            <input
              type="email"
              value={profileEmail}
              className="portal-input"
              readOnly
            />
          </label>
          <label>
            <span className="text-ink mb-2 block text-sm font-semibold">
              Şəhər
            </span>
            <input
              name="location"
              defaultValue={user?.location}
              className="portal-input"
            />
          </label>
          <label>
            <span className="text-ink mb-2 block text-sm font-semibold">
              Peşəkar rol
            </span>
            <select
              name="role"
              defaultValue={user?.role}
              className="portal-input"
              required
            >
              {!professionalRoles.some((role) => role === user?.role) ? (
                <option value={user?.role}>{user?.role}</option>
              ) : null}
              {professionalRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className="text-ink mb-2 block text-sm font-semibold">
              Bio
            </span>
            <textarea
              rows={4}
              name="bio"
              defaultValue={user?.bio}
              className="portal-input resize-none"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span
            className="text-muted flex items-center gap-2 text-xs"
            aria-live="polite"
          >
            {error ? (
              <>{error}</>
            ) : saved ? (
              <>
                <CheckCircle className="text-accent" size={17} weight="fill" />
                Dəyişikliklər yadda saxlanıldı
              </>
            ) : (
              <>
                <ShieldCheck size={17} />
                Məlumatlarınız təhlükəsiz saxlanılır
              </>
            )}
          </span>
          <button
            type="submit"
            disabled={pending}
            className="from-deep to-accent flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <FloppyDisk size={18} weight="fill" />
            {pending ? 'Saxlanılır...' : 'Dəyişiklikləri saxla'}
          </button>
        </div>
      </form>
    </section>
  )
}

export function UserPortalPage() {
  useDocumentTitle('İstifadəçi kabineti | TƏMAS')

  return (
    <PortalProvider>
      <PortalContent />
    </PortalProvider>
  )
}
