import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  PlatformSettingsContext,
  type PlatformModules,
} from '@/context/PlatformSettingsContext'
import { useAuth } from '@/hooks/useAuth'
import { publicApi, superAdminApi } from '@/services/api'

const defaultModules: PlatformModules = {
  qrScanner: true,
  pdfBuilder: true,
  notifications: true,
}

export function PlatformSettingsProvider({
  children,
}: {
  children: ReactNode
}) {
  const { account } = useAuth()
  const [settings, setSettings] = useState({
    allowGuestNetworking: false,
    modules: defaultModules,
  })

  useEffect(() => {
    const controller = new AbortController()

    publicApi
      .settings(controller.signal)
      .then((loaded) =>
        setSettings({
          allowGuestNetworking: loaded.allowGuestNetworking,
          modules: { ...defaultModules, ...loaded.modules },
        }),
      )
      .catch(() => {
        // Keep the defaults when the API is unreachable.
      })

    return () => controller.abort()
  }, [])

  const isSuperAdmin = account?.type === 'super-admin'

  const setAllowGuestNetworking = useCallback(
    (enabled: boolean) => {
      setSettings((current) => ({ ...current, allowGuestNetworking: enabled }))
      if (isSuperAdmin) {
        void superAdminApi
          .updateSettings({ allowGuestNetworking: enabled })
          .catch(() => undefined)
      }
    },
    [isSuperAdmin],
  )

  const setModuleEnabled = useCallback(
    (module: keyof PlatformModules, enabled: boolean) => {
      setSettings((current) => ({
        ...current,
        modules: { ...current.modules, [module]: enabled },
      }))
      if (isSuperAdmin) {
        void superAdminApi
          .updateSettings({ modules: { [module]: enabled } })
          .catch(() => undefined)
      }
    },
    [isSuperAdmin],
  )

  const value = useMemo(
    () => ({ ...settings, setAllowGuestNetworking, setModuleEnabled }),
    [settings, setAllowGuestNetworking, setModuleEnabled],
  )

  return (
    <PlatformSettingsContext value={value}>{children}</PlatformSettingsContext>
  )
}
