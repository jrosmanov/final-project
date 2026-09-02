import { use } from 'react'
import { PortalContext } from '@/context/PortalContext'

export function usePortal() {
  const context = use(PortalContext)

  if (!context) {
    throw new Error('usePortal must be used inside PortalProvider')
  }

  return context
}
