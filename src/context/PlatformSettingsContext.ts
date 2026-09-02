import { createContext } from 'react'

export interface PlatformModules {
  qrScanner: boolean
  pdfBuilder: boolean
  notifications: boolean
}

export interface PlatformSettingsContextValue {
  allowGuestNetworking: boolean
  modules: PlatformModules
  setAllowGuestNetworking: (enabled: boolean) => void
  setModuleEnabled: (module: keyof PlatformModules, enabled: boolean) => void
}

export const PlatformSettingsContext =
  createContext<PlatformSettingsContextValue | null>(null)
