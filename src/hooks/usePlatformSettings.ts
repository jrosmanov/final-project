import { use } from 'react'
import { PlatformSettingsContext } from '@/context/PlatformSettingsContext'

export function usePlatformSettings() {
  const context = use(PlatformSettingsContext)
  if (!context) {
    throw new Error(
      'usePlatformSettings must be used inside PlatformSettingsProvider',
    )
  }
  return context
}
