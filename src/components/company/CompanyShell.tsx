import * as Dialog from '@radix-ui/react-dialog'
import {
  CalendarDots,
  CaretDown,
  ChartLineUp,
  GearSix,
  House,
  List,
  SignOut,
  Storefront,
  Ticket,
  UsersThree,
  UserSwitch,
  X,
  type Icon,
} from '@phosphor-icons/react'
import { useState } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useBasePath } from '@/hooks/useBasePath'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'

interface CompanyNavigationItem {
  label: string
  description: string
  to: string
  icon: Icon
  end?: boolean
}

function getNavigationItems(base: string): CompanyNavigationItem[] {
  return [
    {
      label: 'İcmal',
      description: 'Əməliyyat mərkəzi',
      to: base,
      icon: House,
      end: true,
    },
    {
      label: 'Tədbirlər',
      description: 'Yarat və idarə et',
      to: `${base}/events`,
      icon: CalendarDots,
    },
    {
      label: 'Biletlər',
      description: 'Növlər və bilet sahibləri',
      to: `${base}/tickets`,
      icon: Ticket,
    },
    {
      label: 'Stendlər',
      description: 'Zallar və yerləşdirmə',
      to: `${base}/stands`,
      icon: Storefront,
    },
    {
      label: 'İştirakçılar',
      description: 'Müraciətlər və təsdiqlər',
      to: `${base}/attendees`,
      icon: UsersThree,
    },
    {
      label: 'Dəstəkçilər',
      description: 'Giriş və check-in heyəti',
      to: `${base}/supporters`,
      icon: UserSwitch,
    },
    {
      label: 'Analitika',
      description: 'Axın və nəticələr',
      to: `${base}/analytics`,
      icon: ChartLineUp,
    },
    {
      label: 'Şirkət profili',
      description: 'Korporativ məlumatlar',
      to: `${base}/profile`,
      icon: GearSix,
    },
  ]
}

const pageMeta: Record<string, { eyebrow: string; title: string }> = {
  '': { eyebrow: 'Əməliyyat mərkəzi', title: 'İdarəetmə paneli' },
  '/events': { eyebrow: 'Tədbir portfeli', title: 'Tədbirlər' },
  '/events/create': {
    eyebrow: 'Tədbir konstruktoru',
    title: 'Yeni tədbir',
  },
  '/tickets': {
    eyebrow: 'Bilet əməliyyatları',
    title: 'Biletlər',
  },
  '/stands': {
    eyebrow: 'Sərgi xəritəsi',
    title: 'Stendlər idarəetməsi',
  },
  '/attendees': {
    eyebrow: 'Qeydiyyat axını',
    title: 'İştirakçılar və müraciətlər',
  },
  '/supporters': {
    eyebrow: 'Giriş komandası',
    title: 'Dəstəkçilər',
  },
  '/analytics': { eyebrow: 'Canlı göstəricilər', title: 'Analitika' },
  '/profile': {
    eyebrow: 'Təşkilat hesabı',
    title: 'Şirkət profili',
  },
}

function Navigation({
  base,
  onNavigate,
}: {
  base: string
  onNavigate?: () => void
}) {
  return (
    <nav className="space-y-1.5 px-3" aria-label="Şirkət kabineti">
      {getNavigationItems(base).map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex min-h-14 items-center gap-3 overflow-hidden rounded-2xl px-3.5 transition-[background-color,color,transform,box-shadow] active:scale-[0.99] ${
                isActive
                  ? 'text-deep bg-white shadow-[0_12px_34px_rgba(0,0,0,0.16)]'
                  : 'text-white/68 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${
                    isActive ? 'bg-accent text-white' : 'bg-white/8'
                  }`}
                >
                  <Icon size={19} weight={isActive ? 'fill' : 'duotone'} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">
                    {item.label}
                  </span>
                  <span
                    className={`mt-0.5 block truncate text-[9px] ${
                      isActive ? 'text-deep/55' : 'text-white/42'
                    }`}
                  >
                    {item.description}
                  </span>
                </span>
                {isActive ? (
                  <span className="bg-accent absolute top-4 right-0 bottom-4 w-1 rounded-l-full" />
                ) : null}
              </>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { session } = useCompanyPortal()
  const base = useBasePath()

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#041780] text-white">
      <div className="flex h-24 shrink-0 items-center border-b border-white/10 px-6">
        <Link to={base} onClick={onNavigate} aria-label="Şirkət paneli">
          <BrandLogo className="w-[154px]" />
        </Link>
        <span className="border-cyan/35 bg-cyan/12 text-cyan ml-2 rounded-md border px-2 py-1 text-[8px] font-bold tracking-[0.16em] uppercase">
          Admin
        </span>
      </div>

      <div className="company-nav-scroll min-h-0 flex-1 overflow-y-auto py-5">
        <p className="px-6 pb-3 text-[9px] font-semibold tracking-[0.18em] text-white/36 uppercase">
          İdarəetmə
        </p>
        <Navigation base={base} onNavigate={onNavigate} />
      </div>

      <div className="border-t border-white/10 p-4">
        {session?.temporary ? (
          <div className="border-cyan/20 bg-cyan/10 mb-3 rounded-2xl border px-3 py-2.5">
            <p className="text-cyan text-[9px] font-bold tracking-[0.12em] uppercase">
              Demo hesab
            </p>
            <p className="mt-1 text-[10px] leading-4 text-white/58">
              Sınaq məlumatları aktivdir
            </p>
          </div>
        ) : null}
        <div className="flex items-center gap-3 rounded-2xl bg-white/7 p-3">
          <span className="from-accent to-cyan text-deep grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold">
            {session?.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-semibold">
              {session?.name}
            </span>
            <span className="mt-0.5 block truncate text-[9px] text-white/45">
              {session?.organization}
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}

export function CompanyShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { session, logout } = useCompanyPortal()
  const base = useBasePath()
  const suffix = pathname.startsWith(base) ? pathname.slice(base.length) : ''
  const meta = pageMeta[suffix] ?? pageMeta['']

  function handleLogout() {
    logout()
    void navigate('/company/login', { replace: true })
  }

  return (
    <div className="company-shell bg-canvas text-ink min-h-[100dvh] overflow-x-hidden">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[278px] lg:block">
        <SidebarContent />
      </aside>

      <Dialog.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-[#020d48]/58 backdrop-blur-sm lg:hidden" />
          <Dialog.Content className="company-mobile-drawer fixed inset-y-0 left-0 z-50 w-[min(88vw,310px)] outline-none lg:hidden">
            <Dialog.Title className="sr-only">
              Şirkət paneli naviqasiyası
            </Dialog.Title>
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
            <Dialog.Close
              className="absolute top-7 right-4 grid size-9 place-items-center rounded-xl border border-white/15 bg-white/10 text-white"
              aria-label="Menyunu bağla"
            >
              <X size={17} weight="bold" />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <main className="min-w-0 lg:pl-[278px]">
        <header className="border-line/25 bg-canvas/88 sticky top-0 z-20 border-b backdrop-blur-2xl">
          <div className="mx-auto flex min-h-20 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 xl:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="border-line/40 bg-surface text-accent grid size-11 shrink-0 place-items-center rounded-xl border lg:hidden"
                aria-label="Naviqasiyanı aç"
              >
                <List size={21} weight="bold" />
              </button>
              <div className="min-w-0">
                <p className="text-accent truncate text-[9px] font-bold tracking-[0.16em] uppercase">
                  {meta.eyebrow}
                </p>
                <h1 className="text-ink truncate text-base font-bold tracking-[-0.025em] sm:text-lg">
                  {meta.title}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((current) => !current)}
                  className="border-line/35 bg-surface hover:border-accent flex min-h-11 items-center gap-2 rounded-xl border px-2.5 transition-colors"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                >
                  <span className="bg-deep grid size-7 place-items-center rounded-lg text-[9px] font-bold text-white">
                    {session?.name.slice(0, 1)}
                  </span>
                  <span className="hidden max-w-32 truncate text-[10px] font-semibold sm:block">
                    {session?.name}
                  </span>
                  <CaretDown className="text-muted" size={13} weight="bold" />
                </button>
                {profileMenuOpen ? (
                  <div
                    className="border-line/35 bg-surface absolute top-[calc(100%+0.5rem)] right-0 w-60 rounded-2xl border p-2 shadow-[0_22px_65px_rgba(4,23,128,0.2)]"
                    role="menu"
                  >
                    <div className="border-line/25 border-b px-3 py-2.5">
                      <p className="text-ink truncate text-xs font-semibold">
                        {session?.organization}
                      </p>
                      <p className="text-muted mt-1 truncate text-[10px]">
                        {session?.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="text-muted hover:bg-accent/8 hover:text-ink mt-1 flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-semibold transition-colors"
                      role="menuitem"
                    >
                      <SignOut size={17} />
                      Hesabdan çıx
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 xl:px-10 xl:py-9">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
