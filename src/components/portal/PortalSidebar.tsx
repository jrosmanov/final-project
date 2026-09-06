import * as Dialog from '@radix-ui/react-dialog'
import {
  CalendarDots,
  BellRinging,
  GearSix,
  House,
  IdentificationBadge,
  List,
  SignOut,
  Ticket,
  UserCircle,
  Storefront,
  VideoCamera,
  X,
  type Icon,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import type { PortalRole, PortalView } from '@/context/PortalContext'
import { useBasePath } from '@/hooks/useBasePath'
import { useAuth } from '@/hooks/useAuth'
import { useApiResource } from '@/hooks/useApiResource'
import { usePortal } from '@/hooks/usePortal'
import { meApi } from '@/services/api'

interface NavItem {
  view: PortalView
  label: string
  icon: Icon
  to: string
  end?: boolean
}

function getBaseItems(base: string): NavItem[] {
  return [
    {
      view: 'overview',
      label: 'İcmal',
      icon: House,
      to: base,
      end: true,
    },
    {
      view: 'catalog',
      label: 'Tədbirlər',
      icon: CalendarDots,
      to: `${base}/events`,
    },
    {
      view: 'my-events',
      label: 'Tədbirlərim',
      icon: Ticket,
      to: `${base}/my-events`,
      end: true,
    },
    {
      view: 'stands',
      label: 'Tədbir stendləri',
      icon: Storefront,
      to: `${base}/stands`,
      end: true,
    },
    {
      view: 'badge',
      label: 'Networking Badge',
      icon: IdentificationBadge,
      to: `${base}/networking-badge`,
      end: true,
    },
    {
      view: 'notifications',
      label: 'Bildirişlər',
      icon: BellRinging,
      to: `${base}/notifications`,
      end: true,
    },
    {
      view: 'settings',
      label: 'Profil ayarları',
      icon: GearSix,
      to: `${base}/profile`,
      end: true,
    },
  ]
}

function getParticipantItems(base: string): NavItem[] {
  return [
    {
      view: 'directory',
      label: 'Stendim',
      icon: Storefront,
      to: `${base}/my-stand`,
      end: true,
    },
    {
      view: 'meetings',
      label: 'Görüşlər və sorğular',
      icon: VideoCamera,
      to: `${base}/meetings`,
      end: true,
    },
  ]
}

interface SidebarPanelProps {
  role: PortalRole
  items: NavItem[]
  unreadNotificationCount: number
  eventCount: number
  accountName: string
  accountInitials: string
  onLogout: () => void
  onClose?: () => void
}

function SidebarPanel({
  role,
  items,
  unreadNotificationCount,
  eventCount,
  accountName,
  accountInitials,
  onLogout,
  onClose,
}: SidebarPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-20 shrink-0 items-center justify-between px-5 lg:h-24 lg:px-7">
        <Link to="/" aria-label="TƏMAS ana səhifə" onClick={onClose}>
          <BrandLogo className="w-[142px]" />
        </Link>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="border-line/45 bg-surface text-muted hover:border-accent hover:text-ink grid size-10 place-items-center rounded-xl border transition-colors"
            aria-label="Naviqasiya panelini bağla"
          >
            <X size={19} weight="bold" />
          </button>
        ) : (
          <ThemeToggle />
        )}
      </div>

      <nav
        className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-2"
        aria-label="İstifadəçi kabineti"
      >
        {items.map((item) => {
          const Icon = item.icon
          const isEventDestination =
            item.view === 'catalog' ||
            item.view === 'my-events' ||
            item.view === 'stands'

          return (
            <NavLink
              key={item.view}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `portal-sidebar-item relative flex min-h-12 w-full items-center gap-3 overflow-hidden rounded-xl px-4 text-left text-sm font-semibold transition-[background-color,color,transform,box-shadow] active:translate-y-px ${
                  isActive
                    ? 'text-brand portal-accent-text'
                    : isEventDestination
                      ? 'text-ink hover:bg-accent/8'
                      : 'text-muted hover:bg-accent/8 hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span className="bg-accent absolute top-2 bottom-2 left-0 w-1 rounded-r-full" />
                  ) : null}
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${
                      isActive
                        ? 'bg-accent text-white'
                        : isEventDestination
                          ? 'bg-accent/10 text-brand portal-accent-text'
                          : 'bg-transparent'
                    }`}
                  >
                    <Icon
                      size={19}
                      weight={
                        isActive || isEventDestination ? 'fill' : 'regular'
                      }
                    />
                  </span>
                  <span>{item.label}</span>
                  {item.view === 'my-events' ? (
                    <span className="border-accent/30 bg-accent/10 text-brand portal-accent-text ml-auto rounded-full border px-2 py-0.5 text-[10px] font-bold">
                      {eventCount}
                    </span>
                  ) : null}
                  {item.view === 'notifications' &&
                  unreadNotificationCount > 0 ? (
                    <span className="bg-accent ml-auto grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {unreadNotificationCount}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="shrink-0 px-4 pb-5">
        <div className="border-line/35 mb-3 flex items-center gap-3 border-t px-2 pt-5">
          <span className="from-brand to-accent grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-sm font-bold text-white">
            {accountInitials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-ink block truncate text-sm font-semibold">
              {accountName}
            </span>
            <span className="text-muted block truncate text-xs">
              {role === 'participant' ? 'İştirakçı' : 'Qonaq hesabı'}
            </span>
          </span>
          <UserCircle className="text-accent" size={19} />
        </div>
        <Link
          to="/login"
          onClick={() => {
            onLogout()
            onClose?.()
          }}
          className="text-muted hover:bg-accent/8 hover:text-ink flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors"
        >
          <SignOut size={19} />
          Çıxış
        </Link>
      </div>
    </div>
  )
}

export function PortalSidebar() {
  const { role, unreadNotificationCount } = usePortal()
  const { account, logout } = useAuth()
  const base = useBasePath()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const user = account?.type === 'user' ? account : null
  const { data: registrations } = useApiResource(
    (signal) => meApi.myEvents(signal),
    [],
    { enabled: Boolean(user) },
  )
  const accountName = user?.name ?? ''
  const accountInitials = user?.initials ?? ''
  const eventCount = registrations?.length ?? 0
  const items =
    role === 'participant'
      ? [...getBaseItems(base), ...getParticipantItems(base)]
      : getBaseItems(base)

  return (
    <>
      <header className="portal-mobile-header border-line/35 bg-surface/90 fixed top-0 right-0 left-0 z-30 flex h-18 items-center justify-between border-b px-4 backdrop-blur-2xl lg:hidden">
        <Link to="/" aria-label="TƏMAS ana səhifə">
          <BrandLogo className="w-[132px]" />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="border-line/45 bg-surface text-ink hover:border-accent grid size-10 place-items-center rounded-full border transition-colors active:scale-95"
            aria-label="Naviqasiya panelini aç"
            aria-expanded={drawerOpen}
          >
            <List size={20} weight="bold" />
          </button>
        </div>
      </header>

      <aside className="portal-sidebar border-line/30 bg-surface/82 fixed inset-y-0 left-0 z-20 hidden w-[282px] border-r backdrop-blur-2xl lg:block">
        <SidebarPanel
          role={role}
          items={items}
          unreadNotificationCount={unreadNotificationCount}
          eventCount={eventCount}
          accountName={accountName}
          accountInitials={accountInitials}
          onLogout={logout}
        />
      </aside>

      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="registration-overlay bg-deep/70 fixed inset-0 z-50 backdrop-blur-sm lg:hidden" />
          <Dialog.Content className="portal-mobile-drawer bg-canvas border-cyan/40 fixed inset-y-0 left-0 z-50 w-[min(88vw,340px)] border-r shadow-[24px_0_80px_rgba(122,58,208,0.3)] lg:hidden">
            <Dialog.Title className="sr-only">
              İstifadəçi kabineti menyusu
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              Kabinet bölmələri arasında keçid edin.
            </Dialog.Description>
            <SidebarPanel
              role={role}
              items={items}
              unreadNotificationCount={unreadNotificationCount}
              eventCount={eventCount}
              accountName={accountName}
              accountInitials={accountInitials}
              onLogout={logout}
              onClose={() => setDrawerOpen(false)}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
