export type MyEventRegistrationType = 'guest' | 'participant'
export type MyEventStatus =
  | 'active-guest'
  | 'payment-pending'
  | 'participant-pending'
  | 'participant-approved'
  | 'participant-declined'
  | 'completed'

export interface MyEventRegistration {
  id?: string
  eventId: string
  registrationType: MyEventRegistrationType
  status: MyEventStatus
  ticketActive: boolean
  ticketCode: string
  qrToken: string
  ticketHolderName: string
  ticketTypeId?: string | null
  ticketTypeName?: string
  ticketPrice?: number
  paymentStatus?:
    | 'not_required'
    | 'pending'
    | 'paid'
    | 'failed'
    | 'refunded'
  paymentOrderId?: string | null
  paymentUrl?: string | null
  checkedIn?: boolean
  email?: string
}
