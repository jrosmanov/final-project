import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AuthContext } from '@/context/AuthContext'
import {
  ApiError,
  authApi,
  onSessionExpired,
  setToken,
  type Account,
  type RegisterPayload,
} from '@/services/api'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [isInitializing, setIsInitializing] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const session = await authApi.restore()
      setToken(session.token)
      setAccount(session.account)
    } catch {
      setToken(null)
      setAccount(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void authApi
      .restore()
      .then((session) => {
        if (!active) return
        setToken(session.token)
        setAccount(session.account)
      })
      .catch(() => {
        if (!active) return
        setToken(null)
        setAccount(null)
      })
      .finally(() => {
        if (!active) return
        setIsInitializing(false)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return onSessionExpired(() => {
      setToken(null)
      setAccount(null)
      setLoading(false)
      setIsInitializing(false)
    })
  }, [])

  const handle = useCallback(
    async (action: () => Promise<{ token: string; account: Account }>) => {
      setError(null)
      try {
        const result = await action()
        setToken(result.token)
        setAccount(result.account)
        return result.account
      } catch (caught) {
        const message =
          caught instanceof ApiError
            ? caught.message
            : 'Gözlənilməz xəta baş verdi.'
        setError(message)
        throw caught
      }
    },
    [],
  )

  const login = useCallback(
    (username: string, password: string) =>
      handle(() => authApi.login(username, password)),
    [handle],
  )

  const register = useCallback(
    (payload: RegisterPayload) => handle(() => authApi.register(payload)),
    [handle],
  )

  const companyLogin = useCallback(
    (username: string, password: string) =>
      handle(() => authApi.companyLogin(username, password)),
    [handle],
  )

  const supporterLogin = useCallback(
    (id: string, password: string) =>
      handle(() => authApi.supporterLogin(id, password)),
    [handle],
  )

  const superAdminLogin = useCallback(
    (username: string, password: string) =>
      handle(() => authApi.superAdminLogin(username, password)),
    [handle],
  )

  const logout = useCallback(() => {
    void authApi.logout().catch(() => undefined)
    setToken(null)
    setAccount(null)
    setError(null)
  }, [])

  const value = useMemo(
    () => ({
      account,
      loading,
      isInitializing,
      error,
      login,
      register,
      companyLogin,
      supporterLogin,
      superAdminLogin,
      logout,
      refresh,
    }),
    [
      account,
      loading,
      isInitializing,
      error,
      login,
      register,
      companyLogin,
      supporterLogin,
      superAdminLogin,
      logout,
      refresh,
    ],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
