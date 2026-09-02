import { createContext } from 'react'

export type PortalRole = 'guest' | 'participant'
export type PortalView =
  | 'overview'
  | 'catalog'
  | 'my-events'
  | 'stands'
  | 'notifications'
  | 'settings'
  | 'badge'
  | 'directory'
  | 'meetings'
export type MeetingLocationPreference = 'my-stand' | 'their-stand'
export type MeetingRequestStatus = 'pending' | 'accepted' | 'declined'
export type PersonalStandCategory =
  'Texnologiya' | 'Kənd Təsərrüfatı' | 'Reklam' | 'Maliyyə & B2B'

export interface PersonalStandProfile {
  standNumber: string
  hall: string
  location: string
  eventName: string
  companyName: string
  category: PersonalStandCategory
  bio: string
  products: string[]
  contacts: {
    website: string
    linkedin: string
    email: string
    phone: string
  }
}

interface NotificationBase {
  id: string
  createdAt: string
  read: boolean
}

export interface EventPortalNotification extends NotificationBase {
  kind: 'event'
  title: string
  message: string
  eventName: string
}

export interface MeetingPortalNotification extends NotificationBase {
  kind: 'meeting'
  requester: string
  company: string
  standId: string
  hall: string
  proposedTime: string
  location: MeetingLocationPreference
  direction: 'incoming' | 'outgoing'
  status: MeetingRequestStatus
}

export type PortalNotification =
  EventPortalNotification | MeetingPortalNotification

export interface StandMeetingRequestInput {
  company: string
  standId: string
  hall: string
  proposedTime: string
  location: MeetingLocationPreference
}

export interface PortalContextValue {
  role: PortalRole
  activeView: PortalView
  allowGuestNetworking: boolean
  notifications: PortalNotification[]
  unreadNotificationCount: number
  personalStand: PersonalStandProfile
  setAllowGuestNetworking: (allowed: boolean) => void
  respondToMeetingRequest: (
    notificationId: string,
    status: Exclude<MeetingRequestStatus, 'pending'>,
  ) => void
  sendStandMeetingRequest: (request: StandMeetingRequestInput) => void
  updatePersonalStand: (stand: PersonalStandProfile) => void
  markAllNotificationsRead: () => void
}

export const PortalContext = createContext<PortalContextValue | null>(null)
