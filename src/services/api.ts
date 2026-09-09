import fallbackBanner from '@/assets/image/event-banner.png'
import type { EventRecord, EventTicketType } from '@/data/events'
import type { PublicUserProfile } from '@/data/publicUsers'
import type { StandRecord } from '@/data/stands'
import type { MyEventRegistration } from '@/data/myEvents'
import type {
  CompanyApplication,
  CompanyAnalyticsData,
  CompanyEventOption,
  CompanyEventRecord,
  CompanyProfile,
  CompanyStand,
  ExhibitionHall,
  StandAssignmentInput,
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
const inFlightGetRequests = new Map<string, Promise<unknown>>()
const sessionExpiredListeners = new Set<() => void>()
let refreshPromise: Promise<AuthResponse> | null = null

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
  companyId?: string
  retryAfterRefresh?: boolean
}

function abortError() {
  return new DOMException('The request was aborted.', 'AbortError')
}

function withAbortSignal<T>(promise: Promise<T>, signal?: AbortSignal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(abortError())

  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(abortError())
    signal.addEventListener('abort', abort, { once: true })
    promise.then(resolve, reject).finally(() => {
      signal.removeEventListener('abort', abort)
    })
  })
}

async function performRequest<T>(
  path: string,
  method: NonNullable<RequestOptions['method']>,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
) {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers,
      credentials: 'include',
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
    throw new ApiError(
      response.status,
      data?.error ?? 'Sorğu uğursuz oldu.',
      data?.details,
    )
  }

  return payload as T
}

function executeRequest<T>(
  path: string,
  method: NonNullable<RequestOptions['method']>,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
) {
  if (method !== 'GET') {
    return performRequest<T>(path, method, headers, body, signal)
  }

  if (signal?.aborted) return Promise.reject<T>(abortError())

  // Coalesce only currently-running identical reads. This prevents separate
  // consumers (and StrictMode's effect probe) from duplicating network work
  // without turning this client into a persistent cache.
  const key = JSON.stringify([
    path,
    headers.Authorization,
    headers['X-Company-Id'],
  ])
  let shared = inFlightGetRequests.get(key) as Promise<T> | undefined
  if (!shared) {
    shared = performRequest<T>(path, method, headers, body)
    inFlightGetRequests.set(key, shared)
    void shared
      .finally(() => {
        if (inFlightGetRequests.get(key) === shared) {
          inFlightGetRequests.delete(key)
        }
      })
      .catch(() => undefined)
  }
  return withAbortSignal(shared, signal)
}

function notifySessionExpired() {
  sessionExpiredListeners.forEach((listener) => listener())
}

export function onSessionExpired(listener: () => void) {
  sessionExpiredListeners.add(listener)
  return () => {
    sessionExpiredListeners.delete(listener)
  }
}

export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = request<AuthResponse>('/auth/refresh', {
      method: 'POST',
      auth: false,
      retryAfterRefresh: false,
    })
      .then((session) => {
        setToken(session.token)
        return session
      })
      .catch((error: unknown) => {
        setToken(null)
        notifySessionExpired()
        throw error
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function request<T>(
  path: string,
  {
    method = 'GET',
    body,
    signal,
    auth = true,
    companyId,
    retryAfterRefresh = true,
  }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = auth ? getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`
  if (companyId) headers['X-Company-Id'] = companyId

  try {
    return await executeRequest<T>(path, method, headers, body, signal)
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      auth &&
      retryAfterRefresh
    ) {
      await refreshAccessToken()
      return request<T>(path, {
        method,
        body,
        signal,
        auth,
        companyId,
        retryAfterRefresh: false,
      })
    }
    throw error
  }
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
  email: string
  portalRole: 'guest' | 'participant'
  personalStand?: PersonalStandProfile
}

export interface AuthenticatedUserProfile extends PublicUserProfile {
  email: string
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
  email: string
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
  restore: async () => {
    const token = getToken()
    if (token) {
      return { token, account: await request<Account>('/auth/me') }
    }
    return refreshAccessToken()
  },
  logout: () =>
    request<void>('/auth/logout', {
      method: 'POST',
      auth: false,
      retryAfterRefresh: false,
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
  eventTicketTypes: (eventId: string, signal?: AbortSignal) =>
    request<EventTicketType[]>(
      `/events/${encodeURIComponent(eventId)}/ticket-types`,
      { signal, auth: false },
    ),
  user: (id: string, signal?: AbortSignal) =>
    request<PublicUserProfile>(`/users/${encodeURIComponent(id)}`, {
      signal,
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

export type PaymentStatusValue =
  | 'not_required'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded'

/** Response of GET /api/me/registrations/:id/payment-status. */
export interface PaymentStatusInfo {
  registrationId: string
  registrationStatus: 'pending' | 'approved' | 'declined' | 'completed'
  registrationType: 'guest' | 'participant'
  paymentStatus: PaymentStatusValue
  paidAmount: number
  paymentOrderId: string | null
  paidAt: string | null
  updated: boolean
  notApplicable: boolean
}

export const meApi = {
  profile: (signal?: AbortSignal) =>
    request<AuthenticatedUserProfile>('/me/profile', { signal }),
  updateProfile: (
    payload: Partial<{
      name: string
      age: number
      role: string
      bio: string
      company: string
      location: string
      linkedin: string
      github: string
      instagram: string
      facebook: string
    }>,
  ) =>
    request<AuthenticatedUserProfile>('/me/profile', {
      method: 'PUT',
      body: payload,
    }),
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
  approvedEvents: async (signal?: AbortSignal) => {
    const events = await request<EventRecord[]>('/me/approved-events', {
      signal,
    })
    return events.map(normaliseEvent)
  },
  eventStands: (eventId: string, signal?: AbortSignal) =>
    request<StandRecord[]>(`/events/${encodeURIComponent(eventId)}/stands`, {
      signal,
    }),
  stands: (eventId?: string, signal?: AbortSignal) =>
    request<StandRecord[]>(
      eventId ? `/stands?eventId=${encodeURIComponent(eventId)}` : '/stands',
      { signal },
    ),
  register: (payload: {
    eventId: string
    ticketTypeId: string
    registrationType: 'guest' | 'participant'
    email: string
    company?: string
    jobRole?: string
  }) =>
    request<MyEventRegistration>('/me/registrations', {
      method: 'POST',
      body: payload,
    }),
  cancelRegistration: (id: string) =>
    request<{ ok: true }>(`/me/registrations/${id}`, { method: 'DELETE' }),
  paymentStatus: (id: string, signal?: AbortSignal) =>
    request<PaymentStatusInfo>(
      `/me/registrations/${encodeURIComponent(id)}/payment-status`,
      { signal },
    ),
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
  overview: (signal?: AbortSignal, companyId?: string) =>
    request<CompanyOverview>('/company/overview', { signal, companyId }),
  eventOptions: (signal?: AbortSignal, companyId?: string) =>
    request<CompanyEventOption[]>('/company/event-options', {
      signal,
      companyId,
    }),
  approvedParticipants: (
    eventId: string,
    signal?: AbortSignal,
    companyId?: string,
  ) =>
    request<CompanyApplication[]>(
      `/company/participants?eventId=${encodeURIComponent(eventId)}`,
      { signal, companyId },
    ),
  createEvent: (payload: CompanyEventPayload, companyId?: string) =>
    request<CompanyEventRecord>('/company/events', {
      method: 'POST',
      body: payload,
      companyId,
    }),
  updateEvent: (id: string, payload: CompanyEventPayload, companyId?: string) =>
    request<CompanyEventRecord>(`/company/events/${id}`, {
      method: 'PUT',
      body: payload,
      companyId,
    }),
  deleteEvent: (id: string, companyId?: string) =>
    request<{ ok: true }>(`/company/events/${id}`, {
      method: 'DELETE',
      companyId,
    }),
  reviewApplication: (
    id: string,
    status: 'approved' | 'declined',
    companyId?: string,
  ) =>
    request<CompanyApplication>(`/company/applications/${id}`, {
      method: 'PATCH',
      body: { status },
      companyId,
    }),
  checkIn: (
    payload: { qrToken: string } | { registrationId: string },
    companyId?: string,
  ) =>
    request<{
      result: 'success'
      attendee?: CompanyApplication
    }>('/company/check-in', { method: 'POST', body: payload, companyId }),
  addSupporter: (
    payload: { name: string; email: string },
    companyId?: string,
  ) =>
    request<SupporterAccount>('/company/supporters', {
      method: 'POST',
      body: payload,
      companyId,
    }),
  deleteSupporter: (id: string, companyId?: string) =>
    request<{ ok: true }>(`/company/supporters/${id}`, {
      method: 'DELETE',
      companyId,
    }),
  addTicketTier: (payload: Omit<TicketTier, 'id'>, companyId?: string) =>
    request<TicketTier>('/company/ticket-tiers', {
      method: 'POST',
      body: payload,
      companyId,
    }),
  updateTicketTier: (
    id: string,
    payload: Omit<TicketTier, 'id'>,
    companyId?: string,
  ) =>
    request<TicketTier>(`/company/ticket-tiers/${id}`, {
      method: 'PUT',
      body: payload,
      companyId,
    }),
  addTicketHolder: (
    payload: {
      eventId: string
      tierId: string
      name: string
      email: string
    },
    companyId?: string,
  ) =>
    request<TicketHolder>('/company/ticket-holders', {
      method: 'POST',
      body: payload,
      companyId,
    }),
  markTicketDelivered: (id: string, companyId?: string) =>
    request<TicketHolder>(`/company/ticket-holders/${id}/deliver`, {
      method: 'PATCH',
      companyId,
    }),
  addHall: (payload: Omit<ExhibitionHall, 'id'>, companyId?: string) =>
    request<ExhibitionHall>('/company/halls', {
      method: 'POST',
      body: payload,
      companyId,
    }),
  updateHall: (
    id: string,
    payload: Omit<ExhibitionHall, 'id'>,
    companyId?: string,
  ) =>
    request<ExhibitionHall>(`/company/halls/${id}`, {
      method: 'PUT',
      body: payload,
      companyId,
    }),
  addStand: (
    payload: { eventId: string; hallId: string; number: string },
    companyId?: string,
  ) =>
    request<CompanyStand>('/company/stands', {
      method: 'POST',
      body: payload,
      companyId,
    }),
  assignStand: (id: string, participantId: string | null, companyId?: string) =>
    request<CompanyStand>(`/company/stands/${id}/assign`, {
      method: 'PATCH',
      body: { participantId },
      companyId,
    }),
  publishStands: (
    eventId: string,
    assignments: StandAssignmentInput[],
    companyId?: string,
  ) =>
    request<{ published: number }>('/company/stands/publish', {
      method: 'POST',
      body: { eventId, assignments },
      companyId,
    }),
  updateProfile: (profile: CompanyProfile, companyId?: string) =>
    request<CompanyProfile>('/company/profile', {
      method: 'PUT',
      body: profile,
      companyId,
    }),
  analytics: (signal?: AbortSignal, companyId?: string) =>
    request<CompanyAnalyticsData>('/company/analytics', { signal, companyId }),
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
