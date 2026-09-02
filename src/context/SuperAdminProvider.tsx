import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  SuperAdminContext,
  type CompanyCreateInput,
  type CompanyPermissions,
  type ManagedCompany,
  type SuperAdminAuditEntry,
} from '@/context/SuperAdminContext'
import { useAuth } from '@/hooks/useAuth'
import { ApiError, superAdminApi } from '@/services/api'

/**
 * Placeholder used while the company list is empty, so screens that read
 * `selectedCompany` keep rendering instead of crashing on a fresh install.
 */
const placeholderCompany: ManagedCompany = {
  id: '',
  name: 'Təşkilatçı seçilməyib',
  contactEmail: '',
  logoDataUrl: '',
  industry: '',
  plan: 'Free',
  username: '',
  password: '',
  status: 'active',
  createdAt: '',
  permissions: {
    allowPaidTickets: false,
    maxEventCount: 0,
    maxStandsPerEvent: 0,
    allowStandMeetings: false,
    allowGuestNetworking: false,
    commissionRate: 0,
  },
}

export function SuperAdminProvider({ children }: { children: ReactNode }) {
  const { account } = useAuth()
  const isSuperAdmin = account?.type === 'super-admin'

  const [companies, setCompanies] = useState<ManagedCompany[]>([])
  const [auditEntries, setAuditEntries] = useState<SuperAdminAuditEntry[]>([])
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!isSuperAdmin) {
      setCompanies([])
      setAuditEntries([])
      return
    }

    setLoading(true)
    setError(null)
    try {
      const [loadedCompanies, loadedAudit] = await Promise.all([
        superAdminApi.companies(),
        superAdminApi.audit(),
      ])
      setCompanies(loadedCompanies)
      setAuditEntries(loadedAudit)
      setSelectedCompanyId((current) =>
        current && loadedCompanies.some((company) => company.id === current)
          ? current
          : (loadedCompanies[0]?.id ?? ''),
      )
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Məlumatları yükləmək mümkün olmadı.',
      )
    } finally {
      setLoading(false)
    }
  }, [isSuperAdmin])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const selectedCompany =
    companies.find((company) => company.id === selectedCompanyId) ??
    companies[0] ??
    placeholderCompany

  const selectCompany = useCallback((id: string) => {
    setSelectedCompanyId(id)
  }, [])

  const createCompany = useCallback(async (input: CompanyCreateInput) => {
    const created = await superAdminApi.createCompany({
      name: input.name.trim(),
      contactEmail: input.contactEmail.trim(),
      logoDataUrl: input.logoDataUrl,
      industry: input.industry.trim(),
      plan: input.plan,
      username: input.username?.trim() || undefined,
      password: input.password?.trim() || undefined,
    })
    setCompanies((current) => [created, ...current])
    setSelectedCompanyId((current) => current || created.id)
    void superAdminApi
      .audit()
      .then(setAuditEntries)
      .catch(() => undefined)
    return created
  }, [])

  const resetPassword = useCallback(async (id: string) => {
    const { password, company } = await superAdminApi.resetPassword(id)
    setCompanies((current) =>
      current.map((item) => (item.id === id ? company : item)),
    )
    return password
  }, [])

  const toggleCompanyStatus = useCallback(async (id: string) => {
    const updated = await superAdminApi.toggleStatus(id)
    setCompanies((current) =>
      current.map((item) => (item.id === id ? updated : item)),
    )
  }, [])

  const updateCompanyPermissions = useCallback(
    async (id: string, permissions: CompanyPermissions) => {
      const updated = await superAdminApi.updatePermissions(id, permissions)
      setCompanies((current) =>
        current.map((item) => (item.id === id ? updated : item)),
      )
    },
    [],
  )

  const recordAudit = useCallback(
    (entry: Omit<SuperAdminAuditEntry, 'id' | 'time'>) => {
      void superAdminApi
        .recordAudit(entry)
        .then((created) => setAuditEntries((current) => [created, ...current]))
        .catch(() => undefined)
    },
    [],
  )

  const value = useMemo(
    () => ({
      companies,
      selectedCompany,
      auditEntries,
      loading,
      error,
      refresh,
      createCompany,
      selectCompany,
      resetPassword,
      toggleCompanyStatus,
      updateCompanyPermissions,
      recordAudit,
    }),
    [
      companies,
      selectedCompany,
      auditEntries,
      loading,
      error,
      refresh,
      createCompany,
      selectCompany,
      resetPassword,
      toggleCompanyStatus,
      updateCompanyPermissions,
      recordAudit,
    ],
  )

  return <SuperAdminContext value={value}>{children}</SuperAdminContext>
}
