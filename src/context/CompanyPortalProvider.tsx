import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  CompanyPortalContext,
  type ApplicationStatus,
  type CompanyAnalyticsData,
  type CompanyApplication,
  type CompanyEventInput,
  type CompanyEventOption,
  type CompanyPortalPermissions,
  type CompanyProfile,
  type CompanySession,
  type CompanyStandInput,
  type ExhibitionHallInput,
  type SupporterInput,
  type SupporterSession,
  type TicketHolderInput,
  type TicketTierInput,
} from '@/context/CompanyPortalContext'
import { useAuth } from '@/hooks/useAuth'
import { ApiError, companyApi, type CompanyOverview } from '@/services/api'

const emptyProfile: CompanyProfile = {
  organization: '',
  legalName: '',
  email: '',
  phone: '',
  website: '',
  address: '',
  description: '',
  logoDataUrl: '',
}

const defaultPermissions: CompanyPortalPermissions = {
  allowPaidTickets: true,
  maxEventCount: null,
  maxStandsPerEvent: 40,
  allowStandMeetings: true,
  allowGuestNetworking: false,
  commissionRate: 0,
}

const emptyOverview: CompanyOverview = {
  profile: emptyProfile,
  permissions: defaultPermissions,
  events: [],
  applications: [],
  supporters: [],
  ticketTiers: [],
  ticketHolders: [],
  exhibitionHalls: [],
  companyStands: [],
  publishedStandEventIds: [],
}

export function CompanyPortalProvider({
  children,
  companyId,
}: {
  children: ReactNode
  companyId?: string
}) {
  const {
    account,
    companyLogin,
    supporterLogin: supporterSignIn,
    logout: authLogout,
  } = useAuth()

  const [overview, setOverview] = useState<CompanyOverview>(emptyOverview)
  const [analytics, setAnalytics] = useState<CompanyAnalyticsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isCompany = account?.type === 'company'
  const isSupporter = account?.type === 'supporter'
  const isSuperAdminScope =
    account?.type === 'super-admin' && Boolean(companyId)
  const hasPortalAccess = isCompany || isSupporter || isSuperAdminScope

  const session: CompanySession | null = isCompany
    ? {
        name: account.name,
        username: account.username,
        email: account.email,
        organization: account.organization,
        temporary: account.temporary,
      }
    : null

  const supporterSession: SupporterSession | null = isSupporter
    ? { supporterId: account.supporterId, name: account.name }
    : null

  const refresh = useCallback(async () => {
    if (!hasPortalAccess) {
      setOverview(emptyOverview)
      setAnalytics(null)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const [loadedOverview, loadedAnalytics] = await Promise.all([
        companyApi.overview(undefined, companyId),
        companyApi.analytics(undefined, companyId),
      ])
      setOverview(loadedOverview)
      setAnalytics(loadedAnalytics)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Panel məlumatlarını yükləmək mümkün olmadı.',
      )
    } finally {
      setLoading(false)
    }
  }, [hasPortalAccess, companyId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // -------------------------------------------------------------------------
  // Sessions
  // -------------------------------------------------------------------------

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await companyLogin(username, password)
      return result.type === 'company' ? result.username : username
    },
    [companyLogin],
  )

  const logout = useCallback(() => {
    authLogout()
    setOverview(emptyOverview)
    setAnalytics(null)
  }, [authLogout])

  const supporterLogin = useCallback(
    async (id: string, password: string) => {
      try {
        await supporterSignIn(id, password)
        return true
      } catch {
        return false
      }
    },
    [supporterSignIn],
  )

  const supporterLogout = useCallback(() => {
    authLogout()
    setOverview(emptyOverview)
    setAnalytics(null)
  }, [authLogout])

  // -------------------------------------------------------------------------
  // Events
  // -------------------------------------------------------------------------

  const addEvent = useCallback(
    async (event: CompanyEventInput) => {
      const created = await companyApi.createEvent(event, companyId)
      setOverview((current) => ({
        ...current,
        events: [...current.events, created],
      }))
      return created
    },
    [companyId],
  )

  const updateEvent = useCallback(
    async (id: string, event: CompanyEventInput) => {
      const updated = await companyApi.updateEvent(id, event, companyId)
      setOverview((current) => ({
        ...current,
        events: current.events.map((item) => (item.id === id ? updated : item)),
      }))
    },
    [companyId],
  )

  const deleteEvent = useCallback(
    async (id: string) => {
      await companyApi.deleteEvent(id, companyId)
      setOverview((current) => ({
        ...current,
        events: current.events.filter((item) => item.id !== id),
        ticketTiers: current.ticketTiers.filter((tier) => tier.eventId !== id),
        ticketHolders: current.ticketHolders.filter(
          (holder) => holder.eventId !== id,
        ),
        exhibitionHalls: current.exhibitionHalls.filter(
          (hall) => hall.eventId !== id,
        ),
        companyStands: current.companyStands.filter(
          (stand) => stand.eventId !== id,
        ),
      }))
    },
    [companyId],
  )

  const loadEventOptions = useCallback(
    (signal?: AbortSignal): Promise<CompanyEventOption[]> =>
      companyApi.eventOptions(signal, companyId),
    [companyId],
  )

  const loadApprovedParticipants = useCallback(
    (eventId: string, signal?: AbortSignal) =>
      companyApi.approvedParticipants(eventId, signal, companyId),
    [companyId],
  )

  // -------------------------------------------------------------------------
  // Applications & check-in
  // -------------------------------------------------------------------------

  const reviewApplication = useCallback(
    async (id: string, status: Exclude<ApplicationStatus, 'pending'>) => {
      const updated = await companyApi.reviewApplication(id, status, companyId)
      setOverview((current) => ({
        ...current,
        applications: current.applications.map((application) =>
          application.id === id ? updated : application,
        ),
        companyStands:
          status === 'declined'
            ? current.companyStands.map((stand) =>
                stand.eventId === updated.eventId &&
                stand.participantId === updated.userId
                  ? { ...stand, participantId: null, status: 'empty' as const }
                  : stand,
              )
            : current.companyStands,
      }))
    },
    [companyId],
  )

  const applyCheckIn = useCallback(
    (attendee: CompanyApplication | undefined) => {
      if (!attendee) return
      setOverview((current) => ({
        ...current,
        applications: current.applications.map((application) =>
          application.id === attendee.id ? attendee : application,
        ),
      }))
    },
    [],
  )

  const checkInAttendee = useCallback(
    async (id: string) => {
      try {
        const response = await companyApi.checkIn(
          { registrationId: id },
          companyId,
        )
        applyCheckIn(response.attendee)
        return response.result
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) return 'already'
        if (
          error instanceof ApiError &&
          (error.status === 400 || error.status === 404)
        )
          return 'invalid'
        throw error
      }
    },
    [applyCheckIn, companyId],
  )

  const checkInByQrToken = useCallback(
    async (qrToken: string) => {
      try {
        const response = await companyApi.checkIn({ qrToken }, companyId)
        applyCheckIn(response.attendee)
        return response.result
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) return 'already'
        if (
          error instanceof ApiError &&
          (error.status === 400 || error.status === 404)
        )
          return 'invalid'
        throw error
      }
    },
    [applyCheckIn, companyId],
  )

  // -------------------------------------------------------------------------
  // Supporters
  // -------------------------------------------------------------------------

  const addSupporter = useCallback(
    async (supporter: SupporterInput) => {
      const created = await companyApi.addSupporter(supporter, companyId)
      setOverview((current) => ({
        ...current,
        supporters: [created, ...current.supporters],
      }))
      return created
    },
    [companyId],
  )

  const deleteSupporter = useCallback(
    async (id: string) => {
      await companyApi.deleteSupporter(id, companyId)
      setOverview((current) => ({
        ...current,
        supporters: current.supporters.filter((item) => item.id !== id),
      }))
    },
    [companyId],
  )

  // -------------------------------------------------------------------------
  // Tickets
  // -------------------------------------------------------------------------

  const addTicketTier = useCallback(
    async (tier: TicketTierInput) => {
      const created = await companyApi.addTicketTier(tier, companyId)
      setOverview((current) => ({
        ...current,
        ticketTiers: [...current.ticketTiers, created],
      }))
      return created
    },
    [companyId],
  )

  const updateTicketTier = useCallback(
    async (id: string, tier: TicketTierInput) => {
      const updated = await companyApi.updateTicketTier(id, tier, companyId)
      setOverview((current) => ({
        ...current,
        ticketTiers: current.ticketTiers.map((item) =>
          item.id === id ? updated : item,
        ),
      }))
    },
    [companyId],
  )

  const addTicketHolder = useCallback(
    async (holder: TicketHolderInput) => {
      const created = await companyApi.addTicketHolder(holder, companyId)
      setOverview((current) => ({
        ...current,
        ticketHolders: [created, ...current.ticketHolders],
      }))
      return created
    },
    [companyId],
  )

  const markTicketDelivered = useCallback(
    async (id: string) => {
      const updated = await companyApi.markTicketDelivered(id, companyId)
      setOverview((current) => ({
        ...current,
        ticketHolders: current.ticketHolders.map((item) =>
          item.id === id ? updated : item,
        ),
      }))
    },
    [companyId],
  )

  // -------------------------------------------------------------------------
  // Halls & stands
  // -------------------------------------------------------------------------

  const addExhibitionHall = useCallback(
    async (hall: ExhibitionHallInput) => {
      const created = await companyApi.addHall(hall, companyId)
      setOverview((current) => ({
        ...current,
        exhibitionHalls: [...current.exhibitionHalls, created],
      }))
      return created
    },
    [companyId],
  )

  const updateExhibitionHall = useCallback(
    async (id: string, hall: ExhibitionHallInput) => {
      const updated = await companyApi.updateHall(id, hall, companyId)
      setOverview((current) => ({
        ...current,
        exhibitionHalls: current.exhibitionHalls.map((item) =>
          item.id === id ? updated : item,
        ),
      }))
    },
    [companyId],
  )

  const addCompanyStand = useCallback(
    async (stand: CompanyStandInput) => {
      const created = await companyApi.addStand(stand, companyId)
      setOverview((current) => ({
        ...current,
        companyStands: [...current.companyStands, created],
      }))
      return created
    },
    [companyId],
  )

  const assignParticipantToStand = useCallback(
    async (standId: string, participantId: string | null) => {
      const updated = await companyApi.assignStand(
        standId,
        participantId,
        companyId,
      )
      setOverview((current) => ({
        ...current,
        companyStands: current.companyStands.map((stand) =>
          stand.id === standId ? updated : stand,
        ),
      }))
    },
    [companyId],
  )

  const publishStandLayout = useCallback(
    async (
      eventId: string,
      assignments: { standId: string; participantId: string | null }[],
    ) => {
      const { published } = await companyApi.publishStands(
        eventId,
        assignments,
        companyId,
      )
      const assignmentByStand = new Map(
        assignments.map((assignment) => [
          assignment.standId,
          assignment.participantId,
        ]),
      )
      setOverview((current) => ({
        ...current,
        companyStands: current.companyStands.map((stand) =>
          stand.eventId === eventId
            ? {
                ...stand,
                participantId: assignmentByStand.get(stand.id) ?? null,
                status: assignmentByStand.get(stand.id)
                  ? ('published' as const)
                  : ('empty' as const),
              }
            : stand,
        ),
        publishedStandEventIds: assignments.some(
          (assignment) => assignment.participantId,
        )
          ? current.publishedStandEventIds.includes(eventId)
            ? current.publishedStandEventIds
            : [...current.publishedStandEventIds, eventId]
          : current.publishedStandEventIds.filter((id) => id !== eventId),
      }))
      return published
    },
    [companyId],
  )

  // -------------------------------------------------------------------------
  // Profile
  // -------------------------------------------------------------------------

  const updateProfile = useCallback(
    async (profile: CompanyProfile) => {
      const updated = await companyApi.updateProfile(profile, companyId)
      setOverview((current) => ({ ...current, profile: updated }))
    },
    [companyId],
  )

  const value = useMemo(
    () => ({
      session,
      supporterSession,
      loading,
      error,
      events: overview.events,
      applications: overview.applications,
      supporters: overview.supporters,
      ticketTiers: overview.ticketTiers,
      ticketHolders: overview.ticketHolders,
      exhibitionHalls: overview.exhibitionHalls,
      companyStands: overview.companyStands,
      publishedStandEventIds: overview.publishedStandEventIds,
      profile: overview.profile,
      permissions: overview.permissions,
      analytics,
      refresh,
      login,
      logout,
      addEvent,
      updateEvent,
      deleteEvent,
      loadEventOptions,
      loadApprovedParticipants,
      reviewApplication,
      addSupporter,
      deleteSupporter,
      addTicketTier,
      updateTicketTier,
      addTicketHolder,
      markTicketDelivered,
      addExhibitionHall,
      updateExhibitionHall,
      addCompanyStand,
      assignParticipantToStand,
      publishStandLayout,
      updateProfile,
      supporterLogin,
      supporterLogout,
      checkInAttendee,
      checkInByQrToken,
    }),
    [
      session,
      supporterSession,
      loading,
      error,
      overview,
      analytics,
      refresh,
      login,
      logout,
      addEvent,
      updateEvent,
      deleteEvent,
      loadEventOptions,
      loadApprovedParticipants,
      reviewApplication,
      addSupporter,
      deleteSupporter,
      addTicketTier,
      updateTicketTier,
      addTicketHolder,
      markTicketDelivered,
      addExhibitionHall,
      updateExhibitionHall,
      addCompanyStand,
      assignParticipantToStand,
      publishStandLayout,
      updateProfile,
      supporterLogin,
      supporterLogout,
      checkInAttendee,
      checkInByQrToken,
    ],
  )

  return <CompanyPortalContext value={value}>{children}</CompanyPortalContext>
}
