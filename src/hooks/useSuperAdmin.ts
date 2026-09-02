import { use } from 'react'
import { SuperAdminContext } from '@/context/SuperAdminContext'

export function useSuperAdmin() {
  const context = use(SuperAdminContext)
  if (!context)
    throw new Error('useSuperAdmin must be used inside SuperAdminProvider')
  return context
}
