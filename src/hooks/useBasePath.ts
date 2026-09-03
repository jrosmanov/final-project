import { useAuth } from '@/hooks/useAuth'

/**
 * Returns the base dashboard path for the currently authenticated
 * account, e.g. "/johndoe/dashboard" for a user or "/acme/dashboard"
 * for a company. Falls back to sensible defaults when no account is
 * loaded yet (or for account types that don't use a slug-based URL).
 */
export function useBasePath(): string {
  const { account } = useAuth()

  if (!account) return '/login'

  switch (account.type) {
    case 'user':
      return `/${account.username}/dashboard`
    case 'company':
      return `/${account.username}/dashboard`
    case 'supporter':
      return '/supporter/dashboard'
    case 'super-admin':
      return '/super-admin'
    default:
      return '/'
  }
}
