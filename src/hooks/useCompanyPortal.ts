import { use } from 'react'
import { CompanyPortalContext } from '@/context/CompanyPortalContext'

export function useCompanyPortal() {
  const context = use(CompanyPortalContext)

  if (!context) {
    throw new Error(
      'useCompanyPortal must be used inside CompanyPortalProvider',
    )
  }

  return context
}
