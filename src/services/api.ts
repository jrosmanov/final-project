import fallbackBanner from '@/assets/image/event-banner.png'
import type { EventRecord } from '@/data/events'
import type { PublicUserProfile } from '@/data/publicUsers'
import type { StandRecord } from '@/data/stands'
import type { MyEventRegistration } from '@/data/myEvents'
import type {
  CompanyApplication,
  CompanyEventRecord,
  CompanyProfile,
  CompanyStand,
  ExhibitionHall,
  SupporterAccount,
  TicketHolder,
  TicketTier,
} from '@/context/CompanyPortalContext'
import type {
  CompanyPermissions,
  ManagedCompany,
  SuperAdminAuditEntry,
} from '@/context/SuperAdminContext'
import type {
  PersonalStandProfile,
  PortalNotification,
} from '@/context/PortalContext'

const RAW_BASE: string = import.meta.env.VITE_API_BASE_URL ?? ''

/**
 * Empty base = same-origin (single service deploy). Render injects bare
 * hostnames for `fromService` values, so add the scheme when it is missing.
 */
function normaliseBase(value: string) {
  const trimmed = value.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

export const API_BASE_URL = normaliseBase(RAW_BASE)

const TOKEN_KEY = 'temas-auth-token'

export function getToken() {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (typeof window === 'undefined') return
  if (token) window.localStorage.setItem(TOKEN_KEY, token)
  else window.localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  details?: unknown

  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  auth?: boolean
}

export async function request<T>(
  path: string,
  { method = 'GET', body, signal, auth = true }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = auth ? getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, 'Serverə qoşulmaq mümkün olmadı.')
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  const payload = text ? (JSON.parse(text) as unknown) : null

  if (!response.ok) {
    const data = payload as { error?: string; details?: unknown } | null
    if (response.status === 401) setToken(null)
    throw new ApiError(
      response.status,
      data?.error ?? 'Sorğu uğursuz oldu.',
      data?.details,
    )
  }

  return payload as T
}

// ---------------------------------------------------------------------------
// Normalisers
// ---------------------------------------------------------------------------

function normaliseEvent(event: EventRecord): EventRecord {
  return { ...event, banner: event.banner || fallbackBanner }
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export type AccountType = 'user' | 'company' | 'supporter' | 'super-admin'

export interface UserAccount extends PublicUserProfile {
  type: 'user'
  portalRole: 'guest' | 'participant'
  personalStand?: PersonalStandProfile
}

export interface CompanyAccount {
  type: 'company'
  id: string
  name: string
  username: string
  email: string
  organization: string
  temporary: boolean
  profile: CompanyProfile
}

export interface SupporterAccountSession {
  type: 'supporter'
  supporterId: string
  name: string
  companyId: string
}

export interface SuperAdminAccount {
  type: 'super-admin'
  id: string
  name: string
  username: string
}

export type Account =
  UserAccount | CompanyAccount | SupporterAccountSession | SuperAdminAccount

interface AuthResponse {
  token: string
  account: Account
}

export interface RegisterPayload {
  nameSurname: string
  username: string
  password: string
  age: string | number
  role: string
  bio: string
  linkedin: string
  github?: string
  instagram?: string
  facebook?: string
  company?: string
}

export const authApi = {
  register: (payload: RegisterPayload) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    }),
  login: (username: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),
  companyLogin: (username: string, password: string) =>
    request<AuthResponse>('/auth/company/login', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),
  supporterLogin: (id: string, password: string) =>
    request<AuthResponse>('/auth/supporter/login', {
      method: 'POST',
      body: { id, password },
      auth: false,
    }),
  superAdminLogin: (username: string, password: string) =>
    request<AuthResponse>('/auth/super-admin/login', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),
  me: () => request<Account>('/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: true }>('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

export const publicApi = {
  events: async (signal?: AbortSignal) => {
    const events = await request<EventRecord[]>('/events', {
      signal,
      auth: false,
    })
    return events.map(normaliseEvent)
  },
  event: async (id: string, signal?: AbortSignal) => {
    const event = await request<EventRecord>(
      `/events/${encodeURIComponent(id)}`,
      {
        signal,
        auth: false,
      },
    )
    return normaliseEvent(event)
  },
  eventStands: (eventId: string, signal?: AbortSignal) =>
    request<StandRecord[]>(`/events/${encodeURIComponent(eventId)}/stands`, {
      signal,
      auth: false,
    }),
  stands: (eventId?: string, signal?: AbortSignal) =>
    request<StandRecord[]>(
      eventId ? `/stands?eventId=${encodeURIComponent(eventId)}` : '/stands',
      { signal, auth: false },
    ),
  user: (id: string, signal?: AbortSignal) =>
    request<PublicUserProfile>(`/users/${encodeURIComponent(id)}`, {
      signal,
      auth: false,
    }),
  settings: (signal?: AbortSignal) =>
    request<{
      allowGuestNetworking: boolean
      modules: {
        qrScanner: boolean
        pdfBuilder: boolean
        notifications: boolean
      }
    }>('/settings', { signal, auth: false }),
  contact: (payload: {
    name: string
    email: string
    company?: string
    message: string
  }) =>
    request<{ ok: true }>('/contact', {
      method: 'POST',
      body: payload,
      auth: false,
    }),
}

// ---------------------------------------------------------------------------
// Participant portal
// ---------------------------------------------------------------------------

export const meApi = {
  profile: (signal?: AbortSignal) =>
    request<PublicUserProfile>('/me/profile', { signal }),
  updateProfile: (payload: Partial<PublicUserProfile> & { age?: number }) =>
    request<PublicUserProfile>('/me/profile', { method: 'PUT', body: payload }),
  registrations: (signal?: AbortSignal) =>
    request<MyEventRegistration[]>('/me/registrations', { signal }),
  myEvents: async (signal?: AbortSignal) => {
    const rows = await request<
      { registration: MyEventRegistration; event: EventRecord }[]
    >('/me/events', { signal })
    return rows.map((row) => ({
      registration: row.registration,
      event: normaliseEvent(row.event),
    }))
  },
  register: (payload: {
    eventId: string
    registrationType: 'guest' | 'participant'
    company?: string
    jobRole?: string
  }) =>
    request<MyEventRegistration>('/me/registrations', {
      method: 'POST',
      body: payload,
    }),
  cancelRegistration: (id: string) =>
    request<{ ok: true }>(`/me/registrations/${id}`, { method: 'DELETE' }),
  notifications: (signal?: AbortSignal) =>
    request<PortalNotification[]>('/me/notifications', { signal }),
  markAllRead: () =>
    request<{ ok: true }>('/me/notifications/read-all', { method: 'POST' }),
  createMeeting: (payload: {
    company: string
    standId: string
    hall: string
    proposedTime: string
    location: 'my-stand' | 'their-stand'
    targetUserId?: string
  }) =>
    request<PortalNotification>('/me/meetings', {
      method: 'POST',
      body: payload,
    }),
  respondToMeeting: (id: string, status: 'accepted' | 'declined') =>
    request<PortalNotification>(`/me/meetings/${id}`, {
      method: 'PATCH',
      body: { status },
    }),
  stand: (signal?: AbortSignal) =>
    request<PersonalStandProfile>('/me/stand', { signal }),
  updateStand: (stand: PersonalStandProfile) =>
    request<PersonalStandProfile>('/me/stand', { method: 'PUT', body: stand }),
  directory: (eventId?: string, signal?: AbortSignal) =>
    request<PublicUserProfile[]>(
      eventId
        ? `/me/directory?eventId=${encodeURIComponent(eventId)}`
        : '/me/directory',
      { signal },
    ),
}

// ---------------------------------------------------------------------------
// Company portal
// ---------------------------------------------------------------------------

export interface CompanyOverview {
  profile: CompanyProfile
  permissions: CompanyPermissions
  events: CompanyEventRecord[]
  applications: CompanyApplication[]
  supporters: SupporterAccount[]
  ticketTiers: TicketTier[]
  ticketHolders: TicketHolder[]
  exhibitionHalls: ExhibitionHall[]
  companyStands: CompanyStand[]
  publishedStandEventIds: string[]
}

export type CompanyEventPayload = Omit<
  CompanyEventRecord,
  'id' | 'registered' | 'companyId'
>

export const companyApi = {
  overview: (signal?: AbortSignal) =>
    request<CompanyOverview>('/company/overview', { signal }),
  createEvent: (payload: CompanyEventPayload) =>
    request<CompanyEventRecord>('/company/events', {
      method: 'POST',
      body: payload,
    }),
  updateEvent: (id: string, payload: CompanyEventPayload) =>
    request<CompanyEventRecord>(`/company/events/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  deleteEvent: (id: string) =>
    request<{ ok: true }>(`/company/events/${id}`, { method: 'DELETE' }),
  reviewApplication: (id: string, status: 'approved' | 'declined') =>
    request<CompanyApplication>(`/company/applications/${id}`, {
      method: 'PATCH',
      body: { status },
    }),
  checkIn: (payload: { ticketId?: string; registrationId?: string }) =>
    request<{
      result: 'success' | 'already' | 'invalid'
      attendee?: CompanyApplication
    }>('/company/check-in', { method: 'POST', body: payload }),
  addSupporter: (payload: { name: string; email: string }) =>
    request<SupporterAccount>('/company/supporters', {
      method: 'POST',
      body: payload,
    }),
  deleteSupporter: (id: string) =>
    request<{ ok: true }>(`/company/supporters/${id}`, { method: 'DELETE' }),
  addTicketTier: (payload: Omit<TicketTier, 'id'>) =>
    request<TicketTier>('/company/ticket-tiers', {
      method: 'POST',
      body: payload,
    }),
  updateTicketTier: (id: string, payload: Omit<TicketTier, 'id'>) =>
    request<TicketTier>(`/company/ticket-tiers/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  addTicketHolder: (payload: {
    eventId: string
    tierId: string
    name: string
    email: string
  }) =>
    request<TicketHolder>('/company/ticket-holders', {
      method: 'POST',
      body: payload,
    }),
  markTicketDelivered: (id: string) =>
    request<TicketHolder>(`/company/ticket-holders/${id}/deliver`, {
      method: 'PATCH',
    }),
  addHall: (payload: Omit<ExhibitionHall, 'id'>) =>
    request<ExhibitionHall>('/company/halls', {
      method: 'POST',
      body: payload,
    }),
  updateHall: (id: string, payload: Omit<ExhibitionHall, 'id'>) =>
    request<ExhibitionHall>(`/company/halls/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  addStand: (payload: { eventId: string; hallId: string; number: string }) =>
    request<CompanyStand>('/company/stands', { method: 'POST', body: payload }),
  assignStand: (id: string, participantId: string | null) =>
    request<CompanyStand>(`/company/stands/${id}/assign`, {
      method: 'PATCH',
      body: { participantId },
    }),
  publishStands: (eventId: string) =>
    request<{ published: number }>('/company/stands/publish', {
      method: 'POST',
      body: { eventId },
    }),
  updateProfile: (profile: CompanyProfile) =>
    request<CompanyProfile>('/company/profile', {
      method: 'PUT',
      body: profile,
    }),
  analytics: (signal?: AbortSignal) =>
    request<{
      totalEvents: number
      liveEvents: number
      totalRegistrations: number
      approved: number
      pending: number
      checkedIn: number
      capacity: number
      revenue: number
      commission: number
      perEvent: {
        id: string
        title: string
        registered: number
        capacity: number
        status: string
      }[]
    }>('/company/analytics', { signal }),
}

// ---------------------------------------------------------------------------
// Super admin
// ---------------------------------------------------------------------------

export const superAdminApi = {
  companies: (signal?: AbortSignal) =>
    request<ManagedCompany[]>('/super-admin/companies', { signal }),
  createCompany: (payload: {
    name: string
    contactEmail: string
    logoDataUrl?: string
    industry?: string
    plan?: 'Free' | 'Pro' | 'Enterprise'
    username?: string
    password?: string
  }) =>
    request<ManagedCompany>('/super-admin/companies', {
      method: 'POST',
      body: payload,
    }),
  updateCompany: (
    id: string,
    payload: Partial<{
      name: string
      contactEmail: string
      industry: string
      logoDataUrl: string
      plan: 'Free' | 'Pro' | 'Enterprise'
    }>,
  ) =>
    request<ManagedCompany>(`/super-admin/companies/${id}`, {
      method: 'PATCH',
      body: payload,
    }),
  deleteCompany: (id: string) =>
    request<{ ok: true }>(`/super-admin/companies/${id}`, { method: 'DELETE' }),
  resetPassword: (id: string) =>
    request<{ password: string; company: ManagedCompany }>(
      `/super-admin/companies/${id}/reset-password`,
      { method: 'POST' },
    ),
  toggleStatus: (id: string) =>
    request<ManagedCompany>(`/super-admin/companies/${id}/status`, {
      method: 'PATCH',
    }),
  updatePermissions: (id: string, permissions: CompanyPermissions) =>
    request<ManagedCompany>(`/super-admin/companies/${id}/permissions`, {
      method: 'PUT',
      body: permissions,
    }),
  events: (signal?: AbortSignal) =>
    request<(CompanyEventRecord & { companyName: string })[]>(
      '/super-admin/events',
      { signal },
    ),
  participants: (signal?: AbortSignal) =>
    request<CompanyApplication[]>('/super-admin/participants', { signal }),
  users: (signal?: AbortSignal) =>
    request<PublicUserProfile[]>('/super-admin/users', { signal }),
  deleteUser: (id: string) =>
    request<{ ok: true }>(`/super-admin/users/${id}`, { method: 'DELETE' }),
  tickets: (signal?: AbortSignal) =>
    request<(TicketHolder & { eventTitle: string })[]>('/super-admin/tickets', {
      signal,
    }),
  stands: (signal?: AbortSignal) =>
    request<
      (CompanyStand & {
        hallName: string
        eventTitle: string
        participantName: string
      })[]
    >('/super-admin/stands', { signal }),
  supporters: (signal?: AbortSignal) =>
    request<(SupporterAccount & { companyName: string })[]>(
      '/super-admin/supporters',
      { signal },
    ),
  financials: (signal?: AbortSignal) =>
    request<{
      rows: {
        companyId: string
        company: string
        plan: string
        commissionRate: number
        events: number
        revenue: number
        commission: number
      }[]
      totals: { revenue: number; commission: number }
    }>('/super-admin/financials', { signal }),
  stats: (signal?: AbortSignal) =>
    request<{
      companies: number
      events: number
      users: number
      registrations: number
      supporters: number
      stands: number
    }>('/super-admin/stats', { signal }),
  audit: (signal?: AbortSignal) =>
    request<SuperAdminAuditEntry[]>('/super-admin/audit', { signal }),
  recordAudit: (payload: {
    action: string
    actor?: string
    target?: string
    level?: string
  }) =>
    request<SuperAdminAuditEntry>('/super-admin/audit', {
      method: 'POST',
      body: payload,
    }),
  updateSettings: (payload: {
    allowGuestNetworking?: boolean
    modules?: Partial<{
      qrScanner: boolean
      pdfBuilder: boolean
      notifications: boolean
    }>
  }) =>
    request<{
      allowGuestNetworking: boolean
      modules: {
        qrScanner: boolean
        pdfBuilder: boolean
        notifications: boolean
      }
    }>('/super-admin/settings', { method: 'PUT', body: payload }),
}
