import {
  ArrowsClockwise,
  BellRinging,
  Buildings,
  CalendarDots,
  CaretRight,
  ChartLineUp,
  CheckCircle,
  ClockCounterClockwise,
  CurrencyDollar,
  Copy,
  Eye,
  GearSix,
  IdentificationBadge,
  LockKey,
  MagnifyingGlass,
  Plus,
  Power,
  QrCode,
  Receipt,
  ShieldCheck,
  Storefront,
  Ticket,
  UploadSimple,
  UserSwitch,
  UsersThree,
  WarningCircle,
  type Icon,
} from '@phosphor-icons/react'
import {
  useMemo,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { CompanyAttendees } from '@/components/company/CompanyAttendees'
import { CompanyEventCreate } from '@/components/company/CompanyEventCreate'
import { CompanyEvents } from '@/components/company/CompanyEvents'
import { CompanyStands } from '@/components/company/CompanyStands'
import { CompanySupporters } from '@/components/company/CompanySupporters'
import { CompanyTickets } from '@/components/company/CompanyTickets'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import type { PlatformModules } from '@/context/PlatformSettingsContext'
import { SuperAdminProvider } from '@/context/SuperAdminProvider'
import { CompanyPortalProvider } from '@/context/CompanyPortalProvider'
import { useAuth } from '@/hooks/useAuth'
import { SuperAdminLoginPage } from '@/pages/SuperAdminLoginPage'
import type {
  CompanyPermissions,
  CompanyPlan,
  ManagedCompany,
} from '@/context/SuperAdminContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePlatformSettings } from '@/hooks/usePlatformSettings'
import { useSuperAdmin } from '@/hooks/useSuperAdmin'
import { useApiResource } from '@/hooks/useApiResource'
import { superAdminApi } from '@/services/api'
import type { PublicUserProfile } from '@/data/publicUsers'

interface NavItem {
  to: string
  label: string
  icon: Icon
  end?: boolean
}

const navigation: NavItem[] = [
  {
    to: '/super-admin',
    label: 'Platform icmalı',
    icon: ChartLineUp,
    end: true,
  },
  { to: '/super-admin/companies', label: 'Təşkilatçılar', icon: Buildings },
  { to: '/super-admin/events', label: 'Tədbirlər', icon: CalendarDots },
  { to: '/super-admin/tickets', label: 'Biletlər', icon: Ticket },
  { to: '/super-admin/stands', label: 'Stend və zallar', icon: Storefront },
  {
    to: '/super-admin/participants',
    label: 'Müraciətlər',
    icon: IdentificationBadge,
  },
  { to: '/super-admin/supporters', label: 'Dəstəkçilər', icon: UserSwitch },
  { to: '/super-admin/financials', label: 'Maliyyə', icon: CurrencyDollar },
  { to: '/super-admin/users', label: 'İstifadəçilər', icon: UsersThree },
  { to: '/super-admin/moderation', label: 'Moderasiya', icon: ShieldCheck },
  { to: '/super-admin/system', label: 'Sistem modulları', icon: GearSix },
  {
    to: '/super-admin/audit',
    label: 'Audit jurnalı',
    icon: ClockCounterClockwise,
  },
]

function SuperAdminShell() {
  const { companies, selectedCompany, selectCompany } = useSuperAdmin()
  const { account } = useAuth()

  return (
    <div className="super-admin-shell min-h-[100dvh] bg-[#f5f8ff] text-[#041780] dark:bg-[#020a32] dark:text-white">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[276px] border-r border-white/10 bg-[#041780] lg:flex lg:flex-col">
        <Link
          to="/"
          className="flex h-24 items-center px-7"
          aria-label="eBilet Store ana səhifə"
        >
          <BrandLogo className="w-[148px]" />
        </Link>
        <div className="px-5 pb-4">
          <div className="rounded-2xl border border-[#52d2e3]/25 bg-white/[0.07] p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[#52d2e3] text-[#041780]">
                <LockKey size={20} weight="fill" />
              </span>
              <div>
                <p className="text-[10px] font-semibold tracking-[0.14em] text-[#52d2e3] uppercase">
                  Platform girişi
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  Super Admin
                </p>
              </div>
            </div>
          </div>
        </div>
        <nav
          className="flex-1 space-y-1 overflow-y-auto px-4"
          aria-label="Super admin naviqasiyası"
        >
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#059fd2] text-white shadow-[0_10px_26px_rgba(5,159,210,0.28)]'
                      : 'text-white/60 hover:bg-white/[0.07] hover:text-white'
                  }`
                }
              >
                <Icon size={19} weight="duotone" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>
        <div className="p-5">
          <div className="border-t border-white/10 pt-5">
            <p className="text-xs font-semibold text-white">
              {account?.type === 'super-admin' ? account.name : 'Super Admin'}
            </p>
            <p className="mt-1 text-[10px] text-white/42">
              {account?.type === 'super-admin' ? `@${account.username}` : ''}
            </p>
          </div>
        </div>
      </aside>

      <main className="min-w-0 lg:pl-[276px]">
        <header className="sticky top-0 z-20 border-b border-[#041780]/10 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#020a32]/85">
          <div className="flex min-h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 xl:px-10">
            <div>
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#059fd2] uppercase">
                eBilet Control Center
              </p>
              <h1 className="mt-0.5 text-lg font-bold tracking-[-0.03em]">
                Platform idarəetməsi
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link
                to="/"
                className="hidden min-h-11 items-center gap-2 rounded-xl border border-[#041780]/12 bg-white px-4 text-xs font-semibold text-[#041780] transition-colors hover:border-[#059fd2] sm:flex dark:border-white/12 dark:bg-white/[0.06] dark:text-white"
              >
                Sayta bax
                <CaretRight size={15} weight="bold" />
              </Link>
            </div>
          </div>
          <nav
            className="flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden"
            aria-label="Mobil super admin naviqasiyası"
          >
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 rounded-full px-3 py-2 text-[11px] font-semibold ${isActive ? 'bg-[#041780] text-white' : 'bg-[#041780]/6 text-[#041780] dark:bg-white/8 dark:text-white/70'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <div className="sticky top-20 z-10 border-b border-[#52d2e3]/25 bg-[#041780] px-4 py-3 text-white shadow-[0_14px_34px_rgba(4,23,128,0.16)] sm:px-6 lg:px-8 xl:px-10">
          <div className="mx-auto flex max-w-[1600px] flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#52d2e3] text-[#041780]">
                <UserSwitch size={21} weight="fill" />
              </span>
              <div>
                <p className="text-[9px] font-bold tracking-[0.14em] text-[#52d2e3] uppercase">
                  Act as company
                </p>
                <p className="text-xs font-semibold">
                  {selectedCompany.name} admin konteksti
                </p>
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={selectedCompany.id}
                onChange={(event) => selectCompany(event.target.value)}
                className="min-h-10 min-w-0 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white outline-none focus:border-[#52d2e3] sm:min-w-64"
                aria-label="İdarə ediləcək şirkəti seç"
              >
                {companies.map((company) => (
                  <option
                    key={company.id}
                    value={company.id}
                    className="bg-[#041780]"
                  >
                    {company.name} · {company.plan}
                  </option>
                ))}
              </select>
              <Link
                to="/super-admin/events"
                className="flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#059fd2] px-4 text-xs font-bold text-white hover:bg-[#52d2e3] hover:text-[#041780]"
              >
                İdarəetməyə keç
                <CaretRight size={15} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 xl:px-10 xl:py-9">
          <Routes>
            <Route index element={<PlatformOverview />} />
            <Route path="companies" element={<CompaniesPanel />} />
            <Route
              path="events"
              element={
                <CompanyWorkspace>
                  <CompanyEvents />
                </CompanyWorkspace>
              }
            />
            <Route
              path="events/create"
              element={
                <CompanyWorkspace>
                  <CompanyEventCreate />
                </CompanyWorkspace>
              }
            />
            <Route
              path="tickets"
              element={
                <CompanyWorkspace>
                  <CompanyTickets />
                </CompanyWorkspace>
              }
            />
            <Route
              path="stands"
              element={
                <CompanyWorkspace>
                  <CompanyStands />
                </CompanyWorkspace>
              }
            />
            <Route
              path="participants"
              element={
                <CompanyWorkspace>
                  <CompanyAttendees />
                </CompanyWorkspace>
              }
            />
            <Route
              path="supporters"
              element={
                <CompanyWorkspace>
                  <CompanySupporters />
                </CompanyWorkspace>
              }
            />
            <Route path="financials" element={<FinancialsPanel />} />
            <Route path="users" element={<UsersPanel />} />
            <Route path="moderation" element={<ModerationPanel />} />
            <Route path="system" element={<SystemPanel />} />
            <Route path="audit" element={<AuditPanel />} />
            <Route path="*" element={<Navigate to="/super-admin" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <div className="mb-6">
      <p className="text-[10px] font-bold tracking-[0.16em] text-[#059fd2] uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
        {title}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[#041780]/58 dark:text-white/55">
        {description}
      </p>
    </div>
  )
}

function CompanyWorkspace({ children }: { children: ReactNode }) {
  const { selectedCompany } = useSuperAdmin()
  const eventLimit = selectedCompany.permissions.maxEventCount

  return (
    <section>
      <div className="mb-5 flex flex-col gap-4 rounded-3xl border border-[#059fd2]/25 bg-[#059fd2]/7 p-4 sm:flex-row sm:items-center sm:justify-between dark:bg-[#059fd2]/10">
        <div className="flex items-center gap-3">
          <CompanyAvatar company={selectedCompany} />
          <div>
            <p className="text-[9px] font-bold tracking-[0.14em] text-[#059fd2] uppercase">
              Super Admin override
            </p>
            <h2 className="mt-1 text-sm font-bold">
              {selectedCompany.name} adından idarə edilir
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[9px] font-semibold">
          <span className="rounded-full bg-[#041780] px-3 py-1.5 text-white">
            {selectedCompany.plan}
          </span>
          <span className="rounded-full border border-[#041780]/10 bg-white px-3 py-1.5 dark:border-white/10 dark:bg-white/8">
            {eventLimit === null
              ? 'Limitsiz tədbir'
              : `${eventLimit} tədbir limiti`}
          </span>
          <span className="rounded-full border border-[#041780]/10 bg-white px-3 py-1.5 dark:border-white/10 dark:bg-white/8">
            {selectedCompany.permissions.commissionRate}% komissiya
          </span>
        </div>
      </div>
      {selectedCompany.status === 'suspended' ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/7 p-4 text-xs text-red-700 dark:text-red-200">
          <WarningCircle size={18} className="shrink-0" />
          Bu şirkət dayandırılıb. Super Admin baxış və düzəliş edə bilər, lakin
          şirkət admininin girişi bağlıdır.
        </div>
      ) : null}
      <CompanyPortalProvider companyId={selectedCompany.id}>
        {children}
      </CompanyPortalProvider>
    </section>
  )
}

function CompanyAvatar({ company }: { company: ManagedCompany }) {
  if (company.logoDataUrl) {
    return (
      <img
        src={company.logoDataUrl}
        alt=""
        className="size-11 rounded-xl bg-white object-cover"
      />
    )
  }
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#041780] text-xs font-bold text-[#52d2e3]">
      {company.name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')}
    </span>
  )
}

function PlatformOverview() {
  useDocumentTitle('Platform icmalı | eBilet Super Admin')
  const {
    data: stats,
    loading,
    error,
  } = useApiResource((signal) => superAdminApi.stats(signal), [])
  const summaryBars = [
    { label: 'Tədbirlər', value: stats?.events ?? 0 },
    { label: 'İstifadəçilər', value: stats?.users ?? 0 },
    { label: 'Qeydiyyatlar', value: stats?.registrations ?? 0 },
    { label: 'Stendlər', value: stats?.stands ?? 0 },
  ]
  const largestSummaryValue = Math.max(
    1,
    ...summaryBars.map((item) => item.value),
  )
  const metricCards = [
    {
      label: 'Tədbirlər',
      value: String(stats?.events ?? 0),
      delta: `${stats?.companies ?? 0} təşkilatçı`,
      icon: CalendarDots,
    },
    {
      label: 'Platform istifadəçiləri',
      value: String(stats?.users ?? 0),
      delta: `${stats?.registrations ?? 0} qeydiyyat`,
      icon: UsersThree,
    },
    {
      label: 'Qeydiyyatlar',
      value: String(stats?.registrations ?? 0),
      delta: 'Canlı bazadan',
      icon: QrCode,
    },
    {
      label: 'Stendlər',
      value: String(stats?.stands ?? 0),
      delta: `${stats?.supporters ?? 0} dəstəkçi`,
      icon: Receipt,
    },
  ]
  return (
    <>
      <SectionHeading
        eyebrow="Canlı sistem görünüşü"
        title="Platform bu gün"
        description="Tədbir dövriyyəsini, kritik modulları və əməliyyat risklərini vahid idarəetmə səthindən izləyin."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((item) => {
          const Icon = item.icon
          return (
            <article
              key={item.label}
              className="rounded-3xl border border-[#041780]/10 bg-white p-5 shadow-[0_18px_45px_rgba(4,23,128,0.06)] dark:border-white/10 dark:bg-white/[0.055]"
            >
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-[#059fd2]/10 text-[#059fd2]">
                  <Icon size={23} weight="duotone" />
                </span>
                <span className="rounded-full bg-[#52d2e3]/14 px-2.5 py-1 text-[9px] font-bold text-[#0038a1] dark:text-[#52d2e3]">
                  {item.delta}
                </span>
              </div>
              <p className="mt-6 text-3xl font-bold tracking-[-0.05em]">
                {item.value}
              </p>
              <p className="mt-1 text-xs font-medium text-[#041780]/50 dark:text-white/48">
                {item.label}
              </p>
            </article>
          )
        })}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <section className="overflow-hidden rounded-3xl bg-[#041780] p-6 text-white sm:p-7">
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#52d2e3] uppercase">
                Canlı verilənlər bazası
              </p>
              <h3 className="mt-1 text-xl font-bold">
                Platform resurslarının bölgüsü
              </h3>
            </div>
            <span className="rounded-full border border-[#52d2e3]/30 bg-[#52d2e3]/10 px-3 py-1.5 text-[10px] font-semibold text-[#52d2e3]">
              {stats?.registrations ?? 0} qeydiyyat
            </span>
          </div>
          <div className="mt-8 space-y-5">
            {summaryBars.map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-white/68">{item.label}</span>
                  <span className="font-bold text-[#52d2e3]">{item.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#52d2e3]"
                    style={{
                      width: `${Math.max(4, (item.value / largestSummaryValue) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-[#041780]/10 bg-white p-6 dark:border-white/10 dark:bg-white/[0.055]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#059fd2] uppercase">
                Backend əlaqəsi
              </p>
              <h3 className="mt-1 text-xl font-bold">
                {loading
                  ? 'Yoxlanılır'
                  : error
                    ? 'Əlaqə xətası'
                    : 'API və MySQL işləyir'}
              </h3>
            </div>
            <span className="grid size-11 place-items-center rounded-full bg-[#52d2e3]/18 text-[#0038a1] dark:text-[#52d2e3]">
              <CheckCircle size={25} weight="fill" />
            </span>
          </div>
          <div className="mt-7 space-y-4">
            {[
              [
                'REST API',
                error ? 'Xəta' : loading ? 'Yoxlanılır' : 'Operational',
              ],
              [
                'MySQL məlumat qatı',
                error ? 'Xəta' : loading ? 'Yoxlanılır' : 'Operational',
              ],
            ].map(([item, status]) => (
              <div
                key={item}
                className="flex items-center justify-between border-b border-[#041780]/8 pb-3 text-xs last:border-0 dark:border-white/8"
              >
                <span className="font-medium">{item}</span>
                <span className="flex items-center gap-2 text-[10px] text-[#0038a1] dark:text-[#52d2e3]">
                  <i className="size-2 rounded-full bg-[#52d2e3]" />
                  {status}
                </span>
              </div>
            ))}
            {error ? (
              <p className="rounded-xl bg-red-500/8 p-3 text-[10px] text-red-600 dark:text-red-300">
                {error}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </>
  )
}

function CompaniesPanel() {
  useDocumentTitle('Şirkətlər | eBilet Super Admin')
  const {
    companies,
    selectedCompany,
    createCompany,
    selectCompany,
    resetPassword,
    toggleCompanyStatus,
    updateCompanyPermissions,
  } = useSuperAdmin()
  const [formOpen, setFormOpen] = useState(false)
  const [credentialsCompany, setCredentialsCompany] =
    useState<ManagedCompany | null>(null)
  const [permissionsCompany, setPermissionsCompany] =
    useState<ManagedCompany | null>(null)
  const [copied, setCopied] = useState(false)
  const [draft, setDraft] = useState({
    name: '',
    contactEmail: '',
    logoDataUrl: '',
    industry: '',
    plan: 'Pro' as CompanyPlan,
    username: '',
    password: '',
  })

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const company = await createCompany(draft)
    setCredentialsCompany(company)
    setFormOpen(false)
    setDraft({
      name: '',
      contactEmail: '',
      logoDataUrl: '',
      industry: '',
      plan: 'Pro',
      username: '',
      password: '',
    })
  }

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () =>
      setDraft((current) => ({
        ...current,
        logoDataUrl: typeof reader.result === 'string' ? reader.result : '',
      }))
    reader.readAsDataURL(file)
  }

  async function copyCredentials(company: ManagedCompany) {
    await navigator.clipboard.writeText(
      `Şirkət: ${company.name}\nLogin ID: ${company.username}\nŞifrə: ${company.password}\nGiriş: ${window.location.origin}/company/login`,
    )
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  async function handleReset(company: ManagedCompany) {
    const password = await resetPassword(company.id)
    setCredentialsCompany({ ...company, password })
  }

  return (
    <>
      <SectionHeading
        eyebrow="Direct company provisioning"
        title="Şirkət və təşkilatçı hesabları"
        description="Şirkəti birbaşa yaradın, təhlükəsiz giriş məlumatlarını ötürün və hər təşkilat üçün platforma limitlərini ayrıca idarə edin."
      />
      <div className="mb-5 flex flex-col gap-3 rounded-3xl bg-[#041780] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] text-[#52d2e3] uppercase">
            Provisioning desk
          </p>
          <h3 className="mt-1 text-lg font-bold">
            Yeni təşkilatçıya bir dəqiqədə giriş verin
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((current) => !current)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#059fd2] px-5 text-xs font-bold text-white hover:bg-[#52d2e3] hover:text-[#041780]"
        >
          <Plus size={17} weight="bold" />
          Şirkət yarat
        </button>
      </div>

      {formOpen ? (
        <form
          onSubmit={handleCreate}
          className="mb-5 grid gap-4 rounded-3xl border border-[#059fd2]/25 bg-white p-5 shadow-[0_20px_55px_rgba(4,23,128,0.08)] sm:grid-cols-2 dark:bg-white/[0.055]"
        >
          <label>
            <span className="company-field-label">Şirkət adı</span>
            <input
              required
              className="portal-input"
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              placeholder="Caspian Event Lab"
            />
          </label>
          <label>
            <span className="company-field-label">Əlaqə e-poçtu</span>
            <input
              required
              type="email"
              className="portal-input"
              value={draft.contactEmail}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  contactEmail: event.target.value,
                }))
              }
              placeholder="admin@company.az"
            />
          </label>
          <label>
            <span className="company-field-label">Sənaye</span>
            <input
              required
              className="portal-input"
              value={draft.industry}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  industry: event.target.value,
                }))
              }
              placeholder="Tədbir texnologiyaları"
            />
          </label>
          <label>
            <span className="company-field-label">Plan</span>
            <select
              className="portal-input"
              value={draft.plan}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  plan: event.target.value as CompanyPlan,
                }))
              }
            >
              <option>Free</option>
              <option>Pro</option>
              <option>Enterprise</option>
            </select>
          </label>
          <label>
            <span className="company-field-label">
              Login ID{' '}
              <small className="text-muted">(boş saxlasanız avtomatik)</small>
            </span>
            <input
              className="portal-input"
              value={draft.username}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  username: event.target.value,
                }))
              }
              placeholder="company.admin"
            />
          </label>
          <label>
            <span className="company-field-label">
              Şifrə{' '}
              <small className="text-muted">(boş saxlasanız avtomatik)</small>
            </span>
            <input
              className="portal-input"
              value={draft.password}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  password: event.target.value,
                }))
              }
              placeholder="Təhlükəsiz şifrə yaradılacaq"
            />
          </label>
          <label className="sm:col-span-2">
            <span className="company-field-label">Şirkət loqosu</span>
            <span className="border-line/35 bg-canvas/50 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 text-xs font-semibold">
              <UploadSimple size={18} className="text-accent" />
              {draft.logoDataUrl ? 'Loqo seçildi' : 'PNG, JPG və ya WEBP seçin'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogo}
                className="sr-only"
              />
            </span>
          </label>
          <div className="flex justify-end gap-2 border-t border-[#041780]/8 pt-4 sm:col-span-2 dark:border-white/8">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-11 rounded-xl border border-[#041780]/12 px-5 text-xs font-bold dark:border-white/12"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              className="min-h-11 rounded-xl bg-[#0038a1] px-5 text-xs font-bold text-white hover:bg-[#059fd2]"
            >
              Hesabı yarat
            </button>
          </div>
        </form>
      ) : null}

      {credentialsCompany ? (
        <section className="mb-5 overflow-hidden rounded-3xl border border-[#52d2e3]/45 bg-[#041780] text-white shadow-[0_24px_65px_rgba(4,23,128,0.2)]">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.14em] text-[#52d2e3] uppercase">
                <CheckCircle size={16} weight="fill" />
                Credentials generated
              </p>
              <h3 className="mt-2 text-xl font-bold">
                {credentialsCompany.name}
              </h3>
              <div className="mt-4 grid gap-2 font-mono text-xs sm:grid-cols-2">
                <span className="rounded-xl bg-white/8 px-3 py-2">
                  ID: {credentialsCompany.username}
                </span>
                <span className="rounded-xl bg-white/8 px-3 py-2">
                  Şifrə: {credentialsCompany.password}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyCredentials(credentialsCompany)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#52d2e3] px-5 text-xs font-bold text-[#041780]"
            >
              <Copy size={17} weight="bold" />
              {copied ? 'Kopyalandı' : 'Giriş məlumatlarını kopyala'}
            </button>
          </div>
        </section>
      ) : null}

      <div className="space-y-4">
        {companies.map((company) => (
          <article
            key={company.id}
            className={`grid gap-5 rounded-3xl border bg-white p-5 shadow-[0_15px_40px_rgba(4,23,128,0.05)] md:grid-cols-[1fr_auto] md:items-center dark:bg-white/[0.055] ${selectedCompany.id === company.id ? 'border-[#059fd2]' : 'border-[#041780]/10 dark:border-white/10'}`}
          >
            <div className="flex min-w-0 items-center gap-4">
              <CompanyAvatar company={company} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold">{company.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${company.status === 'active' ? 'bg-[#52d2e3]/18 text-[#0038a1] dark:text-[#52d2e3]' : 'bg-red-500/10 text-red-600 dark:text-red-300'}`}
                  >
                    {company.status === 'active' ? 'Aktiv' : 'Dayandırılıb'}
                  </span>
                  <span className="rounded-full bg-[#059fd2]/10 px-2.5 py-1 text-[9px] font-bold text-[#0038a1] dark:text-[#52d2e3]">
                    {company.plan}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-[#041780]/50 dark:text-white/45">
                  {company.industry} · {company.contactEmail}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCredentialsCompany(company)}
                className="grid size-10 place-items-center rounded-xl border border-[#041780]/12 hover:border-[#059fd2] dark:border-white/12"
                aria-label="Giriş məlumatlarına bax"
              >
                <Eye size={17} />
              </button>
              <button
                type="button"
                onClick={() => handleReset(company)}
                className="grid size-10 place-items-center rounded-xl border border-[#041780]/12 hover:border-[#059fd2] dark:border-white/12"
                aria-label="Şifrəni sıfırla"
              >
                <ArrowsClockwise size={17} />
              </button>
              <button
                type="button"
                onClick={() => setPermissionsCompany(company)}
                className="min-h-10 rounded-xl border border-[#041780]/12 px-3 text-[10px] font-bold hover:border-[#059fd2] dark:border-white/12"
              >
                İcazələr
              </button>
              <button
                type="button"
                onClick={() => void toggleCompanyStatus(company.id)}
                className={`flex min-h-10 items-center gap-2 rounded-xl px-3 text-[10px] font-bold ${company.status === 'active' ? 'bg-red-500/10 text-red-600 dark:text-red-300' : 'bg-[#52d2e3]/18 text-[#0038a1] dark:text-[#52d2e3]'}`}
              >
                <Power size={15} />
                {company.status === 'active' ? 'Dayandır' : 'Aktivləşdir'}
              </button>
              <Link
                to="/super-admin/events"
                onClick={() => selectCompany(company.id)}
                className="min-h-10 rounded-xl bg-[#0038a1] px-4 py-3 text-[10px] font-bold text-white hover:bg-[#059fd2]"
              >
                Admin kimi idarə et
              </Link>
            </div>
          </article>
        ))}
      </div>

      {permissionsCompany ? (
        <PermissionsEditor
          company={permissionsCompany}
          onClose={() => setPermissionsCompany(null)}
          onSave={(permissions) => {
            void updateCompanyPermissions(permissionsCompany.id, permissions)
            setPermissionsCompany(null)
          }}
        />
      ) : null}
    </>
  )
}

function PermissionsEditor({
  company,
  onClose,
  onSave,
}: {
  company: ManagedCompany
  onClose: () => void
  onSave: (permissions: CompanyPermissions) => void
}) {
  const [permissions, setPermissions] = useState(company.permissions)
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-[#041780]/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permissions-title"
    >
      <section className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 text-[#041780] shadow-2xl sm:rounded-3xl sm:p-7 dark:bg-[#020a32] dark:text-white">
        <p className="text-[10px] font-bold tracking-[0.14em] text-[#059fd2] uppercase">
          Granular permissions
        </p>
        <h2 id="permissions-title" className="mt-1 text-2xl font-bold">
          {company.name}
        </h2>
        <p className="mt-2 text-xs text-[#041780]/50 dark:text-white/45">
          Şirkət üçün satış, tədbir, stend və networking limitlərini dəyişin.
        </p>
        <div className="mt-6 space-y-3">
          <PermissionToggle
            label="Ödənişli bilet sata bilər"
            checked={permissions.allowPaidTickets}
            onChange={(value) =>
              setPermissions((current) => ({
                ...current,
                allowPaidTickets: value,
              }))
            }
          />
          <PermissionToggle
            label="Stend 1-on-1 görüşləri"
            checked={permissions.allowStandMeetings}
            onChange={(value) =>
              setPermissions((current) => ({
                ...current,
                allowStandMeetings: value,
              }))
            }
          />
          <PermissionToggle
            label="Qonaq networking hüquqları"
            checked={permissions.allowGuestNetworking}
            onChange={(value) =>
              setPermissions((current) => ({
                ...current,
                allowGuestNetworking: value,
              }))
            }
          />
          <div className="grid gap-4 rounded-2xl border border-[#041780]/10 p-4 sm:grid-cols-3 dark:border-white/10">
            <label>
              <span className="company-field-label">Maks. tədbir</span>
              <input
                type="number"
                min="1"
                className="portal-input"
                value={permissions.maxEventCount ?? ''}
                placeholder="Limitsiz"
                onChange={(event) =>
                  setPermissions((current) => ({
                    ...current,
                    maxEventCount: event.target.value
                      ? Number(event.target.value)
                      : null,
                  }))
                }
              />
            </label>
            <label>
              <span className="company-field-label">Maks. stend / tədbir</span>
              <input
                type="number"
                min="0"
                className="portal-input"
                value={permissions.maxStandsPerEvent}
                onChange={(event) =>
                  setPermissions((current) => ({
                    ...current,
                    maxStandsPerEvent: Number(event.target.value),
                  }))
                }
              />
            </label>
            <label>
              <span className="company-field-label">Komissiya %</span>
              <input
                type="number"
                min="0"
                max="5"
                step="0.1"
                className="portal-input"
                value={permissions.commissionRate}
                onChange={(event) =>
                  setPermissions((current) => ({
                    ...current,
                    commissionRate: Math.min(
                      5,
                      Math.max(0, Number(event.target.value)),
                    ),
                  }))
                }
              />
            </label>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-[#041780]/12 px-5 text-xs font-bold dark:border-white/12"
          >
            Ləğv et
          </button>
          <button
            type="button"
            onClick={() => onSave(permissions)}
            className="min-h-11 rounded-xl bg-[#0038a1] px-5 text-xs font-bold text-white hover:bg-[#059fd2]"
          >
            İcazələri saxla
          </button>
        </div>
      </section>
    </div>
  )
}

function PermissionToggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#041780]/10 p-4 dark:border-white/10">
      <span className="text-xs font-semibold">{label}</span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

function FinancialsPanel() {
  useDocumentTitle('Maliyyə | eBilet Super Admin')
  const { selectedCompany, updateCompanyPermissions } = useSuperAdmin()
  const { data: financials } = useApiResource(
    (signal) => superAdminApi.financials(signal),
    [],
  )
  const [commission, setCommission] = useState(
    selectedCompany.permissions.commissionRate,
  )
  useEffect(() => {
    setCommission(selectedCompany.permissions.commissionRate)
  }, [selectedCompany])
  return (
    <>
      <SectionHeading
        eyebrow="Revenue & commissions"
        title="Maliyyə və komissiyalar"
        description="Platform gəlirini izləyin, şirkət üzrə fərdi komissiya dərəcəsini 0–5% aralığında idarə edin və payout cədvəlini təsdiqləyin."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          [
            'Ümumi tədbir gəliri',
            `₼${(financials?.totals.revenue ?? 0).toLocaleString('az')}`,
          ],
          [
            'Platform mənfəəti',
            `₼${(financials?.totals.commission ?? 0).toLocaleString('az')}`,
          ],
          [
            'Təşkilatçı payı',
            `₼${((financials?.totals.revenue ?? 0) - (financials?.totals.commission ?? 0)).toLocaleString('az')}`,
          ],
        ].map(([label, value], index) => (
          <article
            key={label}
            className={`rounded-3xl p-6 ${index === 1 ? 'bg-[#041780] text-white' : 'border border-[#041780]/10 bg-white dark:border-white/10 dark:bg-white/[0.055]'}`}
          >
            <p
              className={`text-xs font-medium ${index === 1 ? 'text-white/55' : 'text-[#041780]/50 dark:text-white/45'}`}
            >
              {label}
            </p>
            <p className="mt-3 text-3xl font-bold tracking-[-0.04em]">
              {value}
            </p>
            <p
              className={`mt-2 text-[10px] ${index === 1 ? 'text-[#52d2e3]' : 'text-[#059fd2]'}`}
            >
              Canlı maliyyə hesablaması
            </p>
          </article>
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <section className="rounded-3xl border border-[#041780]/10 bg-white p-6 dark:border-white/10 dark:bg-white/[0.055]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-bold">{selectedCompany.name}</h3>
              <p className="mt-1 text-xs text-[#041780]/50 dark:text-white/45">
                Fərdi komissiya dərəcəsi
              </p>
            </div>
            <span className="text-3xl font-bold text-[#059fd2]">
              {commission.toFixed(1)}%
            </span>
          </div>
          <input
            aria-label="Komissiya dərəcəsi"
            type="range"
            min="0"
            max="5"
            step="0.1"
            value={commission}
            onChange={(event) => setCommission(Number(event.target.value))}
            className="mt-8 w-full accent-[#059fd2]"
          />
          <div className="mt-2 flex justify-between text-[10px] text-[#041780]/45 dark:text-white/40">
            <span>0%</span>
            <span>5%</span>
          </div>
          <button
            type="button"
            onClick={() =>
              void updateCompanyPermissions(selectedCompany.id, {
                ...selectedCompany.permissions,
                commissionRate: commission,
              })
            }
            className="mt-6 min-h-11 w-full rounded-xl bg-[#0038a1] text-xs font-semibold text-white hover:bg-[#059fd2]"
          >
            Dərəcəni yadda saxla
          </button>
        </section>
        <section className="overflow-hidden rounded-3xl border border-[#041780]/10 bg-white dark:border-white/10 dark:bg-white/[0.055]">
          <div className="border-b border-[#041780]/8 p-5 dark:border-white/8">
            <h3 className="font-bold">Payout cədvəli</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-[#041780]/[0.035] text-[10px] text-[#041780]/45 uppercase dark:bg-white/[0.035] dark:text-white/40">
                <tr>
                  <th className="px-5 py-3">Təşkilatçı</th>
                  <th className="px-5 py-3">Tarix</th>
                  <th className="px-5 py-3">Məbləğ</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {(financials?.rows ?? []).map((row) => (
                  <tr
                    key={row.companyId}
                    className="border-t border-[#041780]/7 dark:border-white/7"
                  >
                    <td className="px-5 py-4 font-semibold">{row.company}</td>
                    <td className="px-5 py-4 text-[#041780]/50 dark:text-white/45">
                      {row.events} tədbir
                    </td>
                    <td className="px-5 py-4 font-bold">
                      ₼{row.revenue.toLocaleString('az')}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-[#52d2e3]/16 px-2.5 py-1 text-[9px] font-bold text-[#0038a1] dark:text-[#52d2e3]">
                        {row.commissionRate}% · ₼
                        {row.commission.toLocaleString('az')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}

function UsersPanel() {
  useDocumentTitle('İstifadəçilər | eBilet Super Admin')
  const { companies } = useSuperAdmin()
  const { data: loadedUsers, setData: setLoadedUsers } = useApiResource<
    PublicUserProfile[]
  >((signal) => superAdminApi.users(signal), [])
  const { data: loadedSupporters } = useApiResource(
    (signal) => superAdminApi.supporters(signal),
    [],
  )
  const [query, setQuery] = useState('')
  const results = useMemo(
    () =>
      [
        ...(loadedUsers ?? []).map((user) => ({
          id: user.id,
          name: user.name,
          email: user.username,
          role: user.role,
          state: user.portalRole === 'participant' ? 'İştirakçı' : 'Qonaq',
          kind: 'user' as const,
        })),
        ...companies.map((company) => ({
          id: company.id,
          name: company.name,
          email: company.contactEmail,
          role: 'Company Admin',
          state: company.status === 'active' ? 'Aktiv' : 'Dayandırılıb',
          kind: 'company' as const,
        })),
        ...(loadedSupporters ?? []).map((supporter) => ({
          id: supporter.id,
          name: supporter.name,
          email: supporter.email,
          role: 'Supporter',
          state: supporter.status === 'active' ? 'Aktiv' : 'İstifadə olunmayıb',
          kind: 'supporter' as const,
        })),
      ].filter((user) =>
        `${user.name} ${user.email} ${user.id} ${user.role}`
          .toLocaleLowerCase('az')
          .includes(query.toLocaleLowerCase('az')),
      ),
    [companies, loadedSupporters, loadedUsers, query],
  )
  return (
    <>
      <SectionHeading
        eyebrow="Central user database"
        title="Qlobal istifadəçi bazası"
        description="Qonaq, iştirakçı, admin və supporter hesablarını bir yerdən axtarın, profillərə baxın və qayda pozuntularında girişi dayandırın."
      />
      <label className="mb-5 flex min-h-12 max-w-xl items-center gap-3 rounded-2xl border border-[#041780]/12 bg-white px-4 focus-within:border-[#059fd2] dark:border-white/12 dark:bg-white/[0.055]">
        <MagnifyingGlass size={19} className="text-[#059fd2]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ad, e-poçt, rol və ya ID ilə axtar"
          className="w-full bg-transparent text-sm outline-none placeholder:text-[#041780]/35 dark:placeholder:text-white/30"
        />
      </label>
      <div className="overflow-hidden rounded-3xl border border-[#041780]/10 bg-white dark:border-white/10 dark:bg-white/[0.055]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#041780] text-[10px] tracking-[0.08em] text-white/55 uppercase">
              <tr>
                <th className="px-5 py-4">İstifadəçi</th>
                <th className="px-5 py-4">Rol</th>
                <th className="px-5 py-4">ID</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Əməliyyat</th>
              </tr>
            </thead>
            <tbody>
              {results.map((user) => {
                return (
                  <tr
                    key={user.id}
                    className="border-t border-[#041780]/7 dark:border-white/7"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold">{user.name}</p>
                      <p className="mt-1 text-[10px] text-[#041780]/45 dark:text-white/40">
                        {user.email}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-[#059fd2]/10 px-2.5 py-1 text-[9px] font-bold text-[#0038a1] dark:text-[#52d2e3]">
                        {user.role}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-[10px]">
                      {user.id}
                    </td>
                    <td className="px-5 py-4">
                      <span className={'text-[#0038a1] dark:text-[#52d2e3]'}>
                        {user.state}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={
                            user.kind === 'user'
                              ? `/users/${user.id}`
                              : '/super-admin/companies'
                          }
                          className="min-h-9 rounded-xl border border-[#041780]/12 px-3 py-2 text-[10px] font-semibold hover:border-[#059fd2] dark:border-white/12"
                        >
                          Profil
                        </Link>
                        {user.kind === 'user' ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (!window.confirm(`${user.name} silinsin?`))
                                return
                              void superAdminApi
                                .deleteUser(user.id)
                                .then(() =>
                                  setLoadedUsers(
                                    (loadedUsers ?? []).filter(
                                      (item) => item.id !== user.id,
                                    ),
                                  ),
                                )
                            }}
                            className="min-h-9 rounded-xl bg-red-500/10 px-3 text-[10px] font-semibold text-red-600 dark:text-red-300"
                          >
                            Sil
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

function ModerationPanel() {
  useDocumentTitle('Moderasiya | eBilet Super Admin')
  return (
    <>
      <SectionHeading
        eyebrow="Content safety"
        title="Qlobal moderasiya"
        description="Şikayət edilən tədbir və stendlərin idarə olunması."
      />
      <div className="rounded-3xl border border-[#041780]/10 bg-white p-8 text-center dark:border-white/10 dark:bg-white/[0.055]">
        <ShieldCheck
          className="mx-auto text-[#059fd2]"
          size={34}
          weight="duotone"
        />
        <h3 className="mt-4 font-bold">Aktiv şikayət yoxdur</h3>
        <p className="mx-auto mt-2 max-w-lg text-xs leading-5 text-[#041780]/48 dark:text-white/43">
          Backend-də moderasiya endpointi əlavə edilənədək burada saxta qeyd
          göstərilmir.
        </p>
      </div>
    </>
  )
}

const moduleMeta: Array<{
  key: keyof PlatformModules
  label: string
  description: string
  icon: Icon
}> = [
  {
    key: 'qrScanner',
    label: 'QR şəkil check-in',
    description: 'Supporter portalında QR şəkli yükləməklə check-in.',
    icon: QrCode,
  },
  {
    key: 'pdfBuilder',
    label: 'PDF bilet generatoru',
    description: 'Bilet və badge-lərin client-side PDF ixracı.',
    icon: Ticket,
  },
  {
    key: 'notifications',
    label: 'Bildiriş göndərişləri',
    description: 'Tədbir yeniləmələri və görüş sorğuları.',
    icon: BellRinging,
  },
]

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-[#52d2e3] focus-visible:ring-offset-2 ${checked ? 'bg-[#059fd2]' : 'bg-[#041780]/18 dark:bg-white/18'}`}
    >
      <span
        className={`absolute top-1 left-0 size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-1'}`}
      />
    </button>
  )
}

function SystemPanel() {
  useDocumentTitle('Sistem modulları | eBilet Super Admin')
  const {
    allowGuestNetworking,
    modules,
    setAllowGuestNetworking,
    setModuleEnabled,
  } = usePlatformSettings()
  return (
    <>
      <SectionHeading
        eyebrow="Global system toggles"
        title="Platform imkanları"
        description="Funksiyaları bütün portallar üzrə dinamik idarə edin. Dəyişikliklər bu brauzerdə dərhal aktiv sessiyalara tətbiq olunur."
      />
      <section className="rounded-3xl border border-[#52d2e3]/35 bg-[#041780] p-6 text-white shadow-[0_24px_65px_rgba(4,23,128,0.2)] sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#52d2e3] text-[#041780]">
              <IdentificationBadge size={24} weight="fill" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.15em] text-[#52d2e3] uppercase">
                Guest networking
              </p>
              <h3 className="mt-1 text-xl font-bold">
                Qonaqlar üçün networking icazəsi
              </h3>
              <p className="mt-2 max-w-2xl text-xs leading-5 text-white/58">
                Aktiv olduqda qonaqlar stend əlaqə məlumatlarını görür və 1-on-1
                görüş sorğusu göndərə bilir.
              </p>
            </div>
          </div>
          <Toggle
            checked={allowGuestNetworking}
            onChange={setAllowGuestNetworking}
            label="Qonaq networking icazəsi"
          />
        </div>
      </section>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {moduleMeta.map((item) => {
          const Icon = item.icon
          return (
            <article
              key={item.key}
              className="rounded-3xl border border-[#041780]/10 bg-white p-6 dark:border-white/10 dark:bg-white/[0.055]"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center rounded-2xl bg-[#059fd2]/10 text-[#059fd2]">
                  <Icon size={22} weight="duotone" />
                </span>
                <Toggle
                  checked={modules[item.key]}
                  onChange={(enabled) => setModuleEnabled(item.key, enabled)}
                  label={item.label}
                />
              </div>
              <h3 className="mt-6 font-bold">{item.label}</h3>
              <p className="mt-2 text-xs leading-5 text-[#041780]/50 dark:text-white/45">
                {item.description}
              </p>
              <p
                className={`mt-5 flex items-center gap-2 text-[10px] font-semibold ${modules[item.key] ? 'text-[#0038a1] dark:text-[#52d2e3]' : 'text-[#041780]/38 dark:text-white/35'}`}
              >
                <i
                  className={`size-2 rounded-full ${modules[item.key] ? 'bg-[#52d2e3]' : 'bg-[#041780]/20 dark:bg-white/20'}`}
                />
                {modules[item.key] ? 'Aktivdir' : 'Dayandırılıb'}
              </p>
            </article>
          )
        })}
      </div>
    </>
  )
}

function AuditPanel() {
  useDocumentTitle('Audit jurnalı | eBilet Super Admin')
  const { auditEntries } = useSuperAdmin()
  return (
    <>
      <SectionHeading
        eyebrow="Security audit log"
        title="Kritik əməliyyat jurnalı"
        description="Giriş, maliyyə və kontent səviyyəsində edilmiş kritik dəyişikliklərin dəyişdirilməz izləmə görünüşü."
      />
      <div className="overflow-hidden rounded-3xl border border-[#041780]/10 bg-white dark:border-white/10 dark:bg-white/[0.055]">
        <div className="flex items-center justify-between border-b border-[#041780]/8 p-5 dark:border-white/8">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#059fd2]/10 text-[#059fd2]">
              <ShieldCheck size={21} weight="fill" />
            </span>
            <div>
              <h3 className="text-sm font-bold">
                Son təhlükəsizlik hadisələri
              </h3>
              <p className="mt-0.5 text-[10px] text-[#041780]/45 dark:text-white/40">
                UTC+4 · dəyişdirilməz qeyd
              </p>
            </div>
          </div>
          <button
            type="button"
            className="min-h-10 rounded-xl border border-[#041780]/12 px-4 text-[10px] font-semibold dark:border-white/12"
          >
            CSV ixrac et
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#041780]/[0.035] text-[10px] text-[#041780]/45 uppercase dark:bg-white/[0.035] dark:text-white/40">
              <tr>
                <th className="px-5 py-3">Əməliyyat</th>
                <th className="px-5 py-3">İcra edən</th>
                <th className="px-5 py-3">Hədəf</th>
                <th className="px-5 py-3">Vaxt</th>
                <th className="px-5 py-3">Kateqoriya</th>
              </tr>
            </thead>
            <tbody>
              {auditEntries.map((row) => (
                <tr
                  key={row.id}
                  className="border-t border-[#041780]/7 dark:border-white/7"
                >
                  <td className="px-5 py-4 font-semibold">{row.action}</td>
                  <td className="px-5 py-4">{row.actor}</td>
                  <td className="px-5 py-4 text-[#041780]/52 dark:text-white/48">
                    {row.target}
                  </td>
                  <td className="px-5 py-4 text-[#041780]/52 dark:text-white/48">
                    {row.time}
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-[#059fd2]/10 px-2.5 py-1 text-[9px] font-bold text-[#0038a1] dark:text-[#52d2e3]">
                      {row.level}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#059fd2]/20 bg-[#059fd2]/6 p-4 text-xs text-[#041780]/60 dark:text-white/55">
        <WarningCircle size={18} className="shrink-0 text-[#059fd2]" />
        <p>
          Audit qeydləri yalnız oxuma rejimindədir. Kritik logların silinməsi və
          ya dəyişdirilməsi platforma səviyyəsində bağlıdır.
        </p>
      </div>
    </>
  )
}

export function SuperAdminPage() {
  const { account, isInitializing } = useAuth()

  if (isInitializing) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-[#f5f8ff] dark:bg-[#020a32]">
        <p className="animate-pulse text-sm font-semibold text-[#041780] dark:text-white">
          Sessiya yoxlanılır...
        </p>
      </div>
    )
  }

  if (account?.type !== 'super-admin') return <SuperAdminLoginPage />

  return (
    <SuperAdminProvider>
      <SuperAdminShell />
    </SuperAdminProvider>
  )
}
