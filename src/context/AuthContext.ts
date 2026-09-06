import { createContext } from 'react'
import type { Account, RegisterPayload } from '@/services/api'

export interface AuthContextValue {
  account: Account | null
  loading: boolean
  isInitializing: boolean
  error: string | null
  login: (username: string, password: string) => Promise<Account>
  register: (payload: RegisterPayload) => Promise<Account>
  companyLogin: (username: string, password: string) => Promise<Account>
  supporterLogin: (id: string, password: string) => Promise<Account>
  superAdminLogin: (username: string, password: string) => Promise<Account>
  logout: () => void
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
