/** Notification -> API response mapper. */
import type { MeetingRequest, Notification, User } from '@prisma/client'
import { relativeTimeAz } from '../utils/format.util'

export type NotificationWithMeeting = Notification & {
  meetingRequest?: (MeetingRequest & { fromUser?: User | null }) | null
}

export function toNotification(notification: NotificationWithMeeting) {
  const base = {
    id: notification.id,
    createdAt: relativeTimeAz(notification.createdAt),
    read: notification.read,
  }

  if (notification.kind === 'meeting' && notification.meetingRequest) {
    const meeting = notification.meetingRequest
    return {
      ...base,
      kind: 'meeting' as const,
      requester: meeting.fromUser?.name ?? 'İştirakçı',
      requesterId: meeting.fromUserId,
      company: meeting.company,
      standId: meeting.standId,
      hall: meeting.hall,
      proposedTime: meeting.proposedTime,
      location: meeting.location === 'my_stand' ? 'my-stand' : 'their-stand',
      direction: notification.direction as 'incoming' | 'outgoing',
      status: meeting.status,
      meetingId: meeting.id,
    }
  }

  return {
    ...base,
    kind: 'event' as const,
    title: notification.title,
    message: notification.message,
    eventName: notification.eventName,
  }
}
