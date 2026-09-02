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
  getToken,
  setToken,
  type Account,
  type RegisterPayload,
} from '@/services/api'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(Boolean(getToken()))
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setAccount(null)
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      setAccount(await authApi.me())
    } catch {
      setToken(null)
      setAccount(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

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
    setToken(null)
    setAccount(null)
    setError(null)
  }, [])

  const value = useMemo(
    () => ({
      account,
      loading,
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
