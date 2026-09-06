import {
  CalendarCheck,
  CalendarDots,
  CheckCircle,
  Clock,
  PaperPlaneTilt,
  UserCircle,
  XCircle,
} from '@phosphor-icons/react'
import type {
  MeetingPortalNotification,
  MeetingRequestStatus,
} from '@/context/PortalContext'
import { usePortal } from '@/hooks/usePortal'

const statusStyles: Record<MeetingRequestStatus, string> = {
  pending: 'border-accent/30 bg-accent/10 text-brand portal-accent-text',
  accepted: 'border-cyan/45 bg-cyan/15 text-deep portal-success-text',
  declined: 'border-brand/20 bg-brand/7 text-muted',
}

const statusLabels: Record<MeetingRequestStatus, string> = {
  pending: 'Gözləyir',
  accepted: 'Qəbul edilib',
  declined: 'İmtina edilib',
}

function StatusIcon({ status }: { status: MeetingRequestStatus }) {
  if (status === 'accepted') return <CheckCircle size={17} weight="fill" />
  if (status === 'declined') return <XCircle size={17} weight="fill" />
  return <Clock size={17} weight="fill" />
}

export function MeetingsPanel() {
  const { notifications, respondToMeetingRequest } = usePortal()
  const meetings = notifications.filter(
    (item): item is MeetingPortalNotification => item.kind === 'meeting',
  )
  const pending = meetings.filter((item) => item.status === 'pending').length
  const accepted = meetings.filter((item) => item.status === 'accepted').length
  return (
    <section>
      <div>
        <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
          <CalendarCheck size={17} weight="fill" />
          İştirakçı Bölməsi
        </p>
        <h1 className="text-ink mt-1 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Görüşlər və Sorğular
        </h1>
        <p className="text-muted mt-2 max-w-[65ch] text-sm leading-6">
          Gələn və göndərilən 1-on-1 networking sorğularını bir yerdə izləyin.
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
          <p className="text-muted text-xs">Gözləyən sorğular</p>
          <p className="text-ink mt-1 text-2xl font-semibold">{pending}</p>
        </div>
        <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
          <p className="text-muted text-xs">Qəbul edilən</p>
          <p className="text-ink mt-1 text-2xl font-semibold">{accepted}</p>
        </div>
        <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
          <p className="text-muted text-xs">Bu tədbirdə</p>
          <p className="text-ink mt-1 text-2xl font-semibold">
            {meetings.length}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3">
        {meetings.map((meeting) => (
          <article
            key={meeting.id}
            className="border-line/35 bg-surface/76 grid gap-4 rounded-2xl border p-4 shadow-[0_14px_42px_rgba(122,58,208,0.065)] backdrop-blur-xl sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5"
          >
            <span className="from-brand to-accent grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-sm font-bold text-white">
              {meeting.requester
                .split(' ')
                .map((part) => part[0])
                .slice(0, 2)
                .join('')}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-ink font-semibold">
                  {meeting.requester}
                </h2>
                <span className="text-muted flex items-center gap-1 text-[10px] font-semibold">
                  {meeting.direction === 'incoming' ? (
                    <UserCircle size={14} />
                  ) : (
                    <PaperPlaneTilt size={14} />
                  )}
                  {meeting.direction === 'incoming' ? 'Gələn' : 'Göndərilən'}
                </span>
              </div>
              <p className="text-muted mt-1 text-xs leading-5">
                {meeting.company} · Stend #{meeting.standId}, {meeting.hall}
              </p>
              <p className="text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                <span className="flex items-center gap-1.5">
                  <CalendarDots size={14} />
                  {meeting.createdAt}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} />
                  {meeting.proposedTime}
                </span>
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusStyles[meeting.status]}`}
              >
                <StatusIcon status={meeting.status} />
                {statusLabels[meeting.status]}
              </span>
              {meeting.direction === 'incoming' &&
              meeting.status === 'pending' ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      respondToMeetingRequest(meeting.id, 'accepted')
                    }
                    className="bg-brand min-h-8 rounded-lg px-2.5 text-[10px] font-semibold text-white"
                  >
                    Qəbul et
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      respondToMeetingRequest(meeting.id, 'declined')
                    }
                    className="border-line/50 text-muted min-h-8 rounded-lg border px-2.5 text-[10px] font-semibold"
                  >
                    İmtina et
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
