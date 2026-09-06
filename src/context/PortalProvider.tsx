import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import {
  PortalContext,
  type MeetingRequestStatus,
  type PersonalStandProfile,
  type PortalNotification,
  type PortalRole,
  type PortalView,
  type StandMeetingRequestInput,
} from '@/context/PortalContext'
import { useAuth } from '@/hooks/useAuth'
import { useBasePath } from '@/hooks/useBasePath'
import { usePlatformSettings } from '@/hooks/usePlatformSettings'
import { meApi } from '@/services/api'

const emptyPersonalStand: PersonalStandProfile = {
  standNumber: '',
  hall: '',
  location: '',
  eventName: '',
  companyName: '',
  category: 'Texnologiya',
  bio: '',
  products: [],
  contacts: { website: '', linkedin: '', email: '', phone: '' },
}

const notificationRefreshIntervalMs = 5 * 60 * 1000

function getViewFromPath(pathname: string, base: string): PortalView | null {
  const suffix = pathname.startsWith(base) ? pathname.slice(base.length) : ''
  if (suffix.startsWith('/my-events')) return 'my-events'
  if (suffix.startsWith('/stands')) return 'stands'
  if (suffix.startsWith('/notifications')) return 'notifications'
  if (suffix.startsWith('/events')) return 'catalog'
  if (suffix.startsWith('/profile')) return 'settings'
  if (suffix.startsWith('/networking-badge')) return 'badge'
  if (suffix.startsWith('/my-stand')) return 'directory'
  if (suffix.startsWith('/meetings')) return 'meetings'
  if (suffix === '') return 'overview'
  return null
}

export function PortalProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const platformSettings = usePlatformSettings()
  const { account } = useAuth()
  const base = useBasePath()
  const activeView = getViewFromPath(pathname, base) ?? 'overview'

  const isUser = account?.type === 'user'
  const accountKey = account && 'id' in account ? account.id : ''
  const role: PortalRole =
    isUser && account.portalRole === 'participant' ? 'participant' : 'guest'

  const [notifications, setNotifications] = useState<PortalNotification[]>([])
  const [personalStand, setPersonalStand] =
    useState<PersonalStandProfile>(emptyPersonalStand)

  const refreshNotifications = useCallback(
    async (signal?: AbortSignal) => {
      if (!isUser) return
      try {
        const loadedNotifications = await meApi.notifications(signal)
        setNotifications(loadedNotifications)
      } catch (error) {
        if ((error as Error)?.name !== 'AbortError') return
      }
    },
    [isUser],
  )

  // Notifications live at portal scope so the badge and both notification
  // views share one polling interval rather than creating competing timers.
  useEffect(() => {
    if (!isUser) return

    const controller = new AbortController()

    const initialRefreshId = window.setTimeout(() => {
      void refreshNotifications(controller.signal)
    }, 0)

    void meApi
      .stand(controller.signal)
      .then((stand) => setPersonalStand(stand ?? emptyPersonalStand))
      .catch(() => undefined)

    const intervalId = window.setInterval(() => {
      void refreshNotifications()
    }, notificationRefreshIntervalMs)

    return () => {
      controller.abort()
      window.clearTimeout(initialRefreshId)
      window.clearInterval(intervalId)
    }
  }, [isUser, accountKey, refreshNotifications])

  const previousView = useRef(activeView)
  useEffect(() => {
    const enteredMeetingsView =
      activeView !== previousView.current && activeView === 'meetings'
    previousView.current = activeView

    if (isUser && enteredMeetingsView) void refreshNotifications()
  }, [activeView, isUser, refreshNotifications])

  const canNetwork =
    role === 'participant' ||
    (role === 'guest' && platformSettings.allowGuestNetworking)

  const setAllowGuestNetworking = useCallback(
    (allowed: boolean) => platformSettings.setAllowGuestNetworking(allowed),
    [platformSettings],
  )

  const respondToMeetingRequest = useCallback(
    (
      notificationId: string,
      status: Exclude<MeetingRequestStatus, 'pending'>,
    ) => {
      if (!canNetwork) return

      // Optimistic update, then reconcile with the server response.
      setNotifications((current) =>
        current.map((notification) =>
          notification.kind === 'meeting' && notification.id === notificationId
            ? { ...notification, status, read: true }
            : notification,
        ),
      )

      void meApi
        .respondToMeeting(notificationId, status)
        .then((updated) => {
          setNotifications((current) =>
            current.map((notification) =>
              notification.id === updated.id ? updated : notification,
            ),
          )
          void refreshNotifications()
        })
        .catch(() => {
          void meApi
            .notifications()
            .then(setNotifications)
            .catch(() => undefined)
        })
    },
    [canNetwork, refreshNotifications],
  )

  const sendStandMeetingRequest = useCallback(
    (request: StandMeetingRequestInput) => {
      if (!canNetwork) return

      void meApi
        .createMeeting({
          company: request.company,
          standId: request.standId,
          hall: request.hall.split(' (')[0],
          proposedTime: request.proposedTime,
          location: request.location,
        })
        .then((notification) =>
          setNotifications((current) => [notification, ...current]),
        )
        .catch(() => undefined)
    },
    [canNetwork],
  )

  const updatePersonalStand = useCallback(
    (stand: PersonalStandProfile) => {
      if (role !== 'participant') return
      setPersonalStand(stand)
      void meApi.updateStand(stand).catch(() => undefined)
    },
    [role],
  )

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.read ? notification : { ...notification, read: true },
      ),
    )
    void meApi
      .markAllRead()
      .then(() => refreshNotifications())
      .catch(() => undefined)
  }, [refreshNotifications])

  const unreadNotificationCount = notifications.reduce(
    (total, notification) => total + Number(!notification.read),
    0,
  )

  const value = useMemo(
    () => ({
      role,
      activeView,
      allowGuestNetworking: platformSettings.allowGuestNetworking,
      notifications,
      unreadNotificationCount,
      personalStand,
      setAllowGuestNetworking,
      respondToMeetingRequest,
      sendStandMeetingRequest,
      updatePersonalStand,
      markAllNotificationsRead,
    }),
    [
      role,
      activeView,
      platformSettings.allowGuestNetworking,
      notifications,
      unreadNotificationCount,
      personalStand,
      setAllowGuestNetworking,
      respondToMeetingRequest,
      sendStandMeetingRequest,
      updatePersonalStand,
      markAllNotificationsRead,
    ],
  )

  return <PortalContext value={value}>{children}</PortalContext>
}
