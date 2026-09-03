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
  type CompanyApplication,
  type CompanyEventInput,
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

export function CompanyPortalProvider({ children }: { children: ReactNode }) {
  const {
    account,
    companyLogin,
    supporterLogin: supporterSignIn,
    logout: authLogout,
  } = useAuth()

  const [overview, setOverview] = useState<CompanyOverview>(emptyOverview)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isCompany = account?.type === 'company'
  const isSupporter = account?.type === 'supporter'
  const hasPortalAccess = isCompany || isSupporter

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
      return
    }

    setLoading(true)
    setError(null)
    try {
      setOverview(await companyApi.overview())
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Panel məlumatlarını yükləmək mümkün olmadı.',
      )
    } finally {
      setLoading(false)
    }
  }, [hasPortalAccess])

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
  }, [authLogout])

  // -------------------------------------------------------------------------
  // Events
  // -------------------------------------------------------------------------

  const addEvent = useCallback(async (event: CompanyEventInput) => {
    const created = await companyApi.createEvent(event)
    setOverview((current) => ({
      ...current,
      events: [...current.events, created],
    }))
    return created
  }, [])

  const updateEvent = useCallback(
    async (id: string, event: CompanyEventInput) => {
      const updated = await companyApi.updateEvent(id, event)
      setOverview((current) => ({
        ...current,
        events: current.events.map((item) => (item.id === id ? updated : item)),
      }))
    },
    [],
  )

  const deleteEvent = useCallback(async (id: string) => {
    await companyApi.deleteEvent(id)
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
  }, [])

  // -------------------------------------------------------------------------
  // Applications & check-in
  // -------------------------------------------------------------------------

  const reviewApplication = useCallback(
    async (id: string, status: Exclude<ApplicationStatus, 'pending'>) => {
      const updated = await companyApi.reviewApplication(id, status)
      setOverview((current) => ({
        ...current,
        applications: current.applications.map((application) =>
          application.id === id ? updated : application,
        ),
      }))
    },
    [],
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
      const response = await companyApi.checkIn({ registrationId: id })
      applyCheckIn(response.attendee)
      return response.result
    },
    [applyCheckIn],
  )

  const checkInByTicket = useCallback(
    async (ticketId: string) => {
      const response = await companyApi.checkIn({ ticketId })
      applyCheckIn(response.attendee)
      return response.result
    },
    [applyCheckIn],
  )

  // -------------------------------------------------------------------------
  // Supporters
  // -------------------------------------------------------------------------

  const addSupporter = useCallback(async (supporter: SupporterInput) => {
    const created = await companyApi.addSupporter(supporter)
    setOverview((current) => ({
      ...current,
      supporters: [created, ...current.supporters],
    }))
    return created
  }, [])

  const deleteSupporter = useCallback(async (id: string) => {
    await companyApi.deleteSupporter(id)
    setOverview((current) => ({
      ...current,
      supporters: current.supporters.filter((item) => item.id !== id),
    }))
  }, [])

  // -------------------------------------------------------------------------
  // Tickets
  // -------------------------------------------------------------------------

  const addTicketTier = useCallback(async (tier: TicketTierInput) => {
    const created = await companyApi.addTicketTier(tier)
    setOverview((current) => ({
      ...current,
      ticketTiers: [...current.ticketTiers, created],
    }))
    return created
  }, [])

  const updateTicketTier = useCallback(
    async (id: string, tier: TicketTierInput) => {
      const updated = await companyApi.updateTicketTier(id, tier)
      setOverview((current) => ({
        ...current,
        ticketTiers: current.ticketTiers.map((item) =>
          item.id === id ? updated : item,
        ),
      }))
    },
    [],
  )

  const addTicketHolder = useCallback(async (holder: TicketHolderInput) => {
    const created = await companyApi.addTicketHolder(holder)
    setOverview((current) => ({
      ...current,
      ticketHolders: [created, ...current.ticketHolders],
    }))
    return created
  }, [])

  const markTicketDelivered = useCallback(async (id: string) => {
    const updated = await companyApi.markTicketDelivered(id)
    setOverview((current) => ({
      ...current,
      ticketHolders: current.ticketHolders.map((item) =>
        item.id === id ? updated : item,
      ),
    }))
  }, [])

  // -------------------------------------------------------------------------
  // Halls & stands
  // -------------------------------------------------------------------------

  const addExhibitionHall = useCallback(async (hall: ExhibitionHallInput) => {
    const created = await companyApi.addHall(hall)
    setOverview((current) => ({
      ...current,
      exhibitionHalls: [...current.exhibitionHalls, created],
    }))
    return created
  }, [])

  const updateExhibitionHall = useCallback(
    async (id: string, hall: ExhibitionHallInput) => {
      const updated = await companyApi.updateHall(id, hall)
      setOverview((current) => ({
        ...current,
        exhibitionHalls: current.exhibitionHalls.map((item) =>
          item.id === id ? updated : item,
        ),
      }))
    },
    [],
  )

  const addCompanyStand = useCallback(async (stand: CompanyStandInput) => {
    const created = await companyApi.addStand(stand)
    setOverview((current) => ({
      ...current,
      companyStands: [...current.companyStands, created],
    }))
    return created
  }, [])

  const assignParticipantToStand = useCallback(
    async (standId: string, participantId: string | null) => {
      const updated = await companyApi.assignStand(standId, participantId)
      setOverview((current) => ({
        ...current,
        companyStands: current.companyStands.map((stand) =>
          stand.id === standId ? updated : stand,
        ),
      }))
    },
    [],
  )

  const publishStandLayout = useCallback(async (eventId: string) => {
    const { published } = await companyApi.publishStands(eventId)
    setOverview((current) => ({
      ...current,
      companyStands: current.companyStands.map((stand) =>
        stand.eventId === eventId && stand.status === 'assigned'
          ? { ...stand, status: 'published' as const }
          : stand,
      ),
      publishedStandEventIds: current.publishedStandEventIds.includes(eventId)
        ? current.publishedStandEventIds
        : [...current.publishedStandEventIds, eventId],
    }))
    return published
  }, [])

  // -------------------------------------------------------------------------
  // Profile
  // -------------------------------------------------------------------------

  const updateProfile = useCallback(async (profile: CompanyProfile) => {
    const updated = await companyApi.updateProfile(profile)
    setOverview((current) => ({ ...current, profile: updated }))
  }, [])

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
      refresh,
      login,
      logout,
      addEvent,
      updateEvent,
      deleteEvent,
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
      checkInByTicket,
    }),
    [
      session,
      supporterSession,
      loading,
      error,
      overview,
      refresh,
      login,
      logout,
      addEvent,
      updateEvent,
      deleteEvent,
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
      checkInByTicket,
    ],
  )

  return <CompanyPortalContext value={value}>{children}</CompanyPortalContext>
}
