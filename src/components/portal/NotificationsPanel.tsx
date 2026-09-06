import {
  BellRinging,
  CalendarCheck,
  CheckCircle,
  Clock,
  MapPin,
  Megaphone,
  PaperPlaneTilt,
  LockKey,
  Storefront,
  UserCircle,
  XCircle,
} from '@phosphor-icons/react'
import { useEffect, useMemo, useRef } from 'react'
import type {
  MeetingLocationPreference,
  MeetingPortalNotification,
  MeetingRequestStatus,
} from '@/context/PortalContext'
import { usePortal } from '@/hooks/usePortal'
import { usePlatformSettings } from '@/hooks/usePlatformSettings'

const locationLabels: Record<MeetingLocationPreference, string> = {
  'my-stand': 'Mənim stəndimdə',
  'their-stand': 'Sənin stəndində',
}

const statusLabels: Record<MeetingRequestStatus, string> = {
  pending: 'Cavab gözləyir',
  accepted: 'Qəbul edildi',
  declined: 'İmtina edildi',
}

const statusStyles: Record<MeetingRequestStatus, string> = {
  pending: 'border-accent/35 bg-accent/10 text-brand portal-accent-text',
  accepted: 'border-cyan/55 bg-cyan/18 text-deep portal-success-text',
  declined: 'border-line/45 bg-canvas/70 text-muted',
}

export function NotificationsPanel() {
  const { modules } = usePlatformSettings()
  const {
    role,
    allowGuestNetworking,
    notifications,
    respondToMeetingRequest,
    markAllNotificationsRead,
  } = usePortal()
  const markedReadOnEntry = useRef(false)

  useEffect(() => {
    if (modules.notifications && !markedReadOnEntry.current) {
      markedReadOnEntry.current = true
      markAllNotificationsRead()
    }
  }, [markAllNotificationsRead, modules.notifications])

  const summary = useMemo(() => {
    let pending = 0
    let accepted = 0
    let updates = 0

    for (const notification of notifications) {
      if (notification.kind === 'event') updates += 1
      else if (notification.status === 'pending') pending += 1
      else if (notification.status === 'accepted') accepted += 1
    }

    return { pending, accepted, updates }
  }, [notifications])

  if (!modules.notifications) {
    return (
      <section className="border-line/35 bg-surface grid min-h-[420px] place-items-center rounded-3xl border p-6 text-center">
        <div>
          <BellRinging className="text-muted/35 mx-auto" size={42} />
          <h1 className="text-ink mt-4 text-2xl font-bold">
            Bildirişlər dayandırılıb
          </h1>
          <p className="text-muted mx-auto mt-2 max-w-md text-sm leading-6">
            Bildiriş göndərişləri platform administratoru tərəfindən müvəqqəti
            söndürülüb.
          </p>
        </div>
      </section>
    )
  }

  return (
    <section>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
            <BellRinging size={18} weight="fill" />
            Bildiriş mərkəzi
          </p>
          <h1 className="text-ink mt-2 text-3xl font-bold tracking-[-0.045em] sm:text-4xl lg:text-5xl">
            Bildirişlər
          </h1>
          <p className="text-muted mt-3 max-w-[68ch] text-sm leading-6">
            Tədbir yeniliklərini və 1-on-1 görüş sorğularını bir yerdən izləyin.
          </p>
        </div>

        <div className="border-cyan/45 bg-cyan/12 text-deep portal-success-text inline-flex w-fit items-center gap-3 rounded-2xl border px-4 py-3">
          <span className="bg-deep text-cyan grid size-9 place-items-center rounded-xl">
            <CalendarCheck size={19} weight="fill" />
          </span>
          <span>
            <span className="block text-[10px] font-semibold">
              Aktiv sorğular
            </span>
            <span className="block text-lg font-bold">{summary.pending}</span>
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Gözləyən sorğular" value={summary.pending} />
        <SummaryCard label="Qəbul edilən" value={summary.accepted} />
        <SummaryCard label="Tədbir yenilikləri" value={summary.updates} />
      </div>

      <div className="mt-6 space-y-3" aria-live="polite">
        {notifications.map((notification) =>
          notification.kind === 'meeting' ? (
            <MeetingNotificationCard
              key={notification.id}
              notification={notification}
              onRespond={respondToMeetingRequest}
              canManageMeetings={role === 'participant' || allowGuestNetworking}
            />
          ) : (
            <article
              key={notification.id}
              className="notification-card border-line/35 bg-surface/78 grid gap-4 rounded-2xl border p-4 shadow-[0_14px_42px_rgba(122,58,208,0.065)] sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5"
            >
              <span className="bg-accent/12 text-brand portal-accent-text grid size-12 place-items-center rounded-2xl">
                <Megaphone size={24} weight="duotone" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-ink font-bold">{notification.title}</h2>
                  {!notification.read ? (
                    <span className="bg-accent size-2 rounded-full" />
                  ) : null}
                </div>
                <p className="text-muted mt-1 text-xs leading-5 sm:text-sm">
                  {notification.message}
                </p>
                <p className="text-brand portal-accent-text mt-2 text-[11px] font-semibold">
                  {notification.eventName}
                </p>
              </div>
              <time className="text-muted text-[11px] font-medium">
                {notification.createdAt}
              </time>
            </article>
          ),
        )}
      </div>
    </section>
  )
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
      <p className="text-muted text-xs">{label}</p>
      <p className="text-ink mt-1 text-2xl font-bold">{value}</p>
    </div>
  )
}

function MeetingNotificationCard({
  notification,
  onRespond,
  canManageMeetings,
}: {
  notification: MeetingPortalNotification
  onRespond: (
    notificationId: string,
    status: Exclude<MeetingRequestStatus, 'pending'>,
  ) => void
  canManageMeetings: boolean
}) {
  const isIncoming = notification.direction === 'incoming'
  const canRespond =
    canManageMeetings && isIncoming && notification.status === 'pending'

  return (
    <article className="notification-card border-cyan/45 bg-surface/82 overflow-hidden rounded-2xl border shadow-[0_18px_48px_rgba(122,58,208,0.08)]">
      <div className="grid gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start sm:p-5">
        <span className="from-deep to-accent grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-sm font-bold text-white">
          {notification.company
            .split(' ')
            .map((word) => word[0])
            .join('')
            .slice(0, 2)}
        </span>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-ink font-bold">{notification.requester}</h2>
            <span className="text-muted flex items-center gap-1 text-[10px] font-semibold">
              {isIncoming ? (
                <UserCircle size={14} />
              ) : (
                <PaperPlaneTilt size={14} />
              )}
              {isIncoming ? 'Gələn sorğu' : 'Göndərilən sorğu'}
            </span>
          </div>
          <p className="text-brand portal-accent-text mt-1 text-xs font-semibold">
            {notification.company}
          </p>

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <MeetingDetail
              icon={Storefront}
              label="Stend"
              value={`#${notification.standId}, ${notification.hall}`}
            />
            <MeetingDetail
              icon={Clock}
              label="Təklif edilən saat"
              value={notification.proposedTime}
            />
            <MeetingDetail
              icon={MapPin}
              label="Görüş yeri"
              value={locationLabels[notification.location]}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
          <span
            className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusStyles[notification.status]}`}
          >
            <MeetingStatusIcon status={notification.status} />
            {statusLabels[notification.status]}
          </span>
          <time className="text-muted text-[10px]">
            {notification.createdAt}
          </time>
        </div>
      </div>

      {canRespond ? (
        <div className="border-line/30 bg-canvas/45 grid gap-2 border-t p-3 sm:grid-cols-2 sm:px-5">
          <button
            type="button"
            onClick={() => onRespond(notification.id, 'accepted')}
            className="bg-brand hover:bg-deep flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-[background-color,transform] active:translate-y-px"
          >
            <CheckCircle size={18} weight="fill" />
            Qəbul Et
          </button>
          <button
            type="button"
            onClick={() => onRespond(notification.id, 'declined')}
            className="border-line/55 bg-surface text-muted hover:border-brand hover:text-ink flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors active:translate-y-px"
          >
            <XCircle size={18} weight="fill" />
            İmtina Et
          </button>
        </div>
      ) : !canManageMeetings &&
        isIncoming &&
        notification.status === 'pending' ? (
        <div className="border-line/30 bg-canvas/45 flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-muted flex items-center gap-2 text-xs font-semibold">
            <LockKey className="text-accent" size={17} weight="fill" />
            Görüş sorğularını yalnız iştirakçı hesabı idarə edə bilər.
          </p>
        </div>
      ) : null}
    </article>
  )
}

type DetailIcon = typeof Clock

function MeetingDetail({
  icon: Icon,
  label,
  value,
}: {
  icon: DetailIcon
  label: string
  value: string
}) {
  return (
    <div className="border-line/30 bg-canvas/55 flex min-w-0 items-start gap-2 rounded-xl border p-3">
      <Icon className="text-accent mt-0.5 shrink-0" size={16} weight="fill" />
      <span className="min-w-0">
        <span className="text-muted block text-[9px] font-semibold">
          {label}
        </span>
        <span className="text-ink mt-0.5 block text-[11px] leading-4 font-bold">
          {value}
        </span>
      </span>
    </div>
  )
}

function MeetingStatusIcon({ status }: { status: MeetingRequestStatus }) {
  if (status === 'accepted') return <CheckCircle size={16} weight="fill" />
  if (status === 'declined') return <XCircle size={16} weight="fill" />
  return <Clock size={16} weight="fill" />
}
