import { createContext } from 'react'

export type CompanyEventStatus = 'live' | 'scheduled' | 'draft'
export type ApplicationStatus = 'pending' | 'approved' | 'declined'
export type TicketDeliveryStatus = 'sent' | 'pending'
export type CompanyStandStatus = 'empty' | 'assigned' | 'published'
export type EventCategory =
  'Texnologiya' | 'Kənd Təsərrüfatı' | 'Reklam' | 'Maliyyə & B2B'

export interface EventAgendaSlot {
  id: string
  time: string
  title: string
  speaker: string
}

export interface EventSpeakerProfile {
  id: string
  name: string
  role: string
  avatarUrl: string
}

export interface StandHallAssignment {
  id: string
  hall: string
  count: number
}

export interface CompanySession {
  name: string
  username: string
  email: string
  organization: string
  temporary: boolean
}

export interface CompanyEventRecord {
  id: string
  companyId?: string
  title: string
  date: string
  endDate: string
  venue: string
  price: string
  capacity: number
  registered: number
  status: CompanyEventStatus
  subtitle?: string
  bannerDataUrl?: string
  startTime?: string
  endTime?: string
  description?: string
  hall?: string
  zone?: string
  mapUrl?: string
  categories?: EventCategory[]
  agenda?: EventAgendaSlot[]
  speakers?: EventSpeakerProfile[]
  standAssignments?: StandHallAssignment[]
}

export interface CompanyEventOption {
  id: string
  title: string
}

export interface CompanyApplication {
  id: string
  userId: string
  name: string
  initials: string
  email: string
  company: string
  role: string
  event: string
  eventId: string
  submittedAt: string
  status: ApplicationStatus
  registrationType: 'guest' | 'participant'
  ticketId: string
  checkedIn: boolean
}

export interface SupporterAccount {
  id: string
  companyId?: string
  name: string
  email: string
  token: string
  password: string
  createdAt: string
  lastActive: string
  status: 'active' | 'unused'
}

export interface SupporterSession {
  supporterId: string
  name: string
}

export interface CompanyProfile {
  organization: string
  legalName: string
  email: string
  phone: string
  website: string
  address: string
  description: string
  logoDataUrl: string
}

export interface TicketTier {
  id: string
  eventId: string
  name: string
  price: number
  allocation: number
  privileges: string[]
  active: boolean
}

export interface TicketHolder {
  id: string
  eventId: string
  name: string
  email: string
  tierId: string
  ticketId: string
  issuedAt: string
  deliveryStatus: TicketDeliveryStatus
}

export interface ExhibitionHall {
  id: string
  eventId: string
  name: string
  zone: EventCategory
  location: string
}

export interface CompanyStand {
  id: string
  eventId: string
  hallId: string
  number: string
  participantId: string | null
  status: CompanyStandStatus
}

export type CompanyEventInput = Omit<CompanyEventRecord, 'id' | 'registered'>
export type SupporterInput = Pick<SupporterAccount, 'name' | 'email'>
export type TicketTierInput = Omit<TicketTier, 'id'>
export type TicketHolderInput = Pick<
  TicketHolder,
  'eventId' | 'name' | 'email' | 'tierId'
>
export type ExhibitionHallInput = Omit<ExhibitionHall, 'id'>
export type CompanyStandInput = Omit<
  CompanyStand,
  'id' | 'participantId' | 'status'
>
export interface StandAssignmentInput {
  standId: string
  participantId: string | null
}

export interface CompanyPortalContextValue {
  session: CompanySession | null
  supporterSession: SupporterSession | null
  loading: boolean
  error: string | null
  events: CompanyEventRecord[]
  applications: CompanyApplication[]
  supporters: SupporterAccount[]
  ticketTiers: TicketTier[]
  ticketHolders: TicketHolder[]
  exhibitionHalls: ExhibitionHall[]
  companyStands: CompanyStand[]
  publishedStandEventIds: string[]
  profile: CompanyProfile
  permissions: CompanyPortalPermissions
  analytics: CompanyAnalyticsData | null
  refresh: () => Promise<void>
  login: (username: string, password: string) => Promise<string>
  logout: () => void
  addEvent: (event: CompanyEventInput) => Promise<CompanyEventRecord>
  updateEvent: (id: string, event: CompanyEventInput) => Promise<void>
  deleteEvent: (id: string) => Promise<void>
  loadEventOptions: (signal?: AbortSignal) => Promise<CompanyEventOption[]>
  loadApprovedParticipants: (
    eventId: string,
    signal?: AbortSignal,
  ) => Promise<CompanyApplication[]>
  reviewApplication: (
    id: string,
    status: Exclude<ApplicationStatus, 'pending'>,
  ) => Promise<void>
  addSupporter: (supporter: SupporterInput) => Promise<SupporterAccount>
  deleteSupporter: (id: string) => Promise<void>
  addTicketTier: (tier: TicketTierInput) => Promise<TicketTier>
  updateTicketTier: (id: string, tier: TicketTierInput) => Promise<void>
  addTicketHolder: (holder: TicketHolderInput) => Promise<TicketHolder>
  markTicketDelivered: (id: string) => Promise<void>
  addExhibitionHall: (hall: ExhibitionHallInput) => Promise<ExhibitionHall>
  updateExhibitionHall: (id: string, hall: ExhibitionHallInput) => Promise<void>
  addCompanyStand: (stand: CompanyStandInput) => Promise<CompanyStand>
  assignParticipantToStand: (
    standId: string,
    participantId: string | null,
  ) => Promise<void>
  publishStandLayout: (
    eventId: string,
    assignments: StandAssignmentInput[],
  ) => Promise<number>
  updateProfile: (profile: CompanyProfile) => Promise<void>
  supporterLogin: (id: string, password: string) => Promise<boolean>
  supporterLogout: () => void
  checkInAttendee: (id: string) => Promise<'success' | 'already' | 'invalid'>
  checkInByQrToken: (
    qrToken: string,
  ) => Promise<'success' | 'already' | 'invalid'>
}

export interface CompanyPortalPermissions {
  allowPaidTickets: boolean
  maxEventCount: number | null
  maxStandsPerEvent: number
  allowStandMeetings: boolean
  allowGuestNetworking: boolean
  commissionRate: number
}

export interface CompanyAnalyticsData {
  totalEvents: number
  liveEvents: number
  totalRegistrations: number
  approved: number
  pending: number
  checkedIn: number
  capacity: number
  revenue: number
  commission: number
  perEvent: Array<{
    id: string
    title: string
    registered: number
    capacity: number
    status: string
  }>
}

export const CompanyPortalContext =
  createContext<CompanyPortalContextValue | null>(null)
