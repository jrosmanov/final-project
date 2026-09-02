export type MyEventRegistrationType = 'guest' | 'participant'
export type MyEventStatus =
  | 'active-guest'
  | 'participant-pending'
  | 'participant-approved'
  | 'participant-declined'
  | 'completed'

export interface MyEventRegistration {
  id?: string
  eventId: string
  registrationType: MyEventRegistrationType
  status: MyEventStatus
  ticketCode: string
  checkedIn?: boolean
}
