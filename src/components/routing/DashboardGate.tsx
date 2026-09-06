import type { ReactNode } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { useAuth } from '@/hooks/useAuth'

function GateFallback() {
  return (
    <main
      className="bg-canvas grid min-h-[100dvh] place-items-center"
      aria-busy="true"
    >
      <div className="text-deep flex flex-col items-center gap-3 font-semibold">
        <BrandLogo className="w-[150px] animate-pulse motion-reduce:animate-none" />
        Səhifə hazırlanır
      </div>
    </main>
  )
}

function joinBase(base: string, rest: string) {
  return rest ? `${base}/${rest}` : base
}

/**
 * Matches "/:slug/dashboard/*". Renders the correct portal (user or
 * company) for whichever account is currently authenticated. If the
 * slug in the URL doesn't match that account's own username, the user
 * is redirected to their own dashboard URL — visiting someone else's
 * slug never grants access to their dashboard, since access is always
 * decided by the logged-in session, not the URL.
 */
export function DashboardGate({
  userElement,
  companyElement,
  supporterElement,
}: {
  userElement: ReactNode
  companyElement: ReactNode
  supporterElement: ReactNode
}) {
  const { slug = '', '*': rest = '' } = useParams()
  const { account, isInitializing } = useAuth()

  if (isInitializing) return <GateFallback />
  if (!account) return <Navigate to="/login" replace />

  if (account.type === 'user') {
    if (account.username !== slug) {
      return (
        <Navigate
          to={joinBase(`/${account.username}/dashboard`, rest)}
          replace
        />
      )
    }
    return <>{userElement}</>
  }

  if (account.type === 'company') {
    if (account.username !== slug) {
      return (
        <Navigate
          to={joinBase(`/${account.username}/dashboard`, rest)}
          replace
        />
      )
    }
    return <>{companyElement}</>
  }

  if (account.type === 'supporter') {
    if (slug !== 'supporter') {
      return <Navigate to="/supporter/dashboard" replace />
    }
    return <>{supporterElement}</>
  }
  if (account.type === 'super-admin') {
    return <Navigate to="/super-admin" replace />
  }

  return <Navigate to="/" replace />
}

/** Old "/dashboard/*" links redirect to the account's slug-based URL. */
export function LegacyUserDashboardRedirect() {
  const { '*': rest = '' } = useParams()
  const { account, isInitializing } = useAuth()

  if (isInitializing) return <GateFallback />
  if (account?.type === 'user') {
    return (
      <Navigate to={joinBase(`/${account.username}/dashboard`, rest)} replace />
    )
  }
  return <Navigate to="/login" replace />
}

/** Old "/company/*" links redirect to the company's slug-based URL. */
export function LegacyCompanyDashboardRedirect() {
  const { '*': rest = '' } = useParams()
  const { account, isInitializing } = useAuth()

  if (isInitializing) return <GateFallback />
  if (account?.type === 'company') {
    return (
      <Navigate to={joinBase(`/${account.username}/dashboard`, rest)} replace />
    )
  }
  return <Navigate to="/company/login" replace />
}
