import { createContext } from 'react'

export type CompanyPlan = 'Free' | 'Pro' | 'Enterprise'
export type CompanyStatus = 'active' | 'suspended'

export interface CompanyPermissions {
  allowPaidTickets: boolean
  maxEventCount: number | null
  maxStandsPerEvent: number
  allowStandMeetings: boolean
  allowGuestNetworking: boolean
  commissionRate: number
}

export interface ManagedCompany {
  id: string
  name: string
  contactEmail: string
  logoDataUrl: string
  industry: string
  plan: CompanyPlan
  username: string
  password: string
  status: CompanyStatus
  createdAt: string
  permissions: CompanyPermissions
}

export interface CompanyCreateInput {
  name: string
  contactEmail: string
  logoDataUrl: string
  industry: string
  plan: CompanyPlan
  username?: string
  password?: string
}

export interface SuperAdminAuditEntry {
  id: string
  action: string
  actor: string
  target: string
  time: string
  level: 'Giriş' | 'Maliyyə' | 'Məzmun' | 'Təhlükəsizlik' | 'Əməliyyat'
}

export interface SuperAdminContextValue {
  companies: ManagedCompany[]
  selectedCompany: ManagedCompany
  auditEntries: SuperAdminAuditEntry[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  createCompany: (input: CompanyCreateInput) => Promise<ManagedCompany>
  selectCompany: (id: string) => void
  resetPassword: (id: string) => Promise<string>
  toggleCompanyStatus: (id: string) => Promise<void>
  updateCompanyPermissions: (
    id: string,
    permissions: CompanyPermissions,
  ) => Promise<void>
  recordAudit: (entry: Omit<SuperAdminAuditEntry, 'id' | 'time'>) => void
}

export const SuperAdminContext = createContext<SuperAdminContextValue | null>(
  null,
)
