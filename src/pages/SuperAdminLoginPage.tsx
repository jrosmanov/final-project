import { ArrowRight, LockKey, ShieldCheck, User } from '@phosphor-icons/react'
import { useActionState } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useAuth } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'

interface LoginState {
  error: string
}

const initialState: LoginState = { error: '' }

export function SuperAdminLoginPage() {
  useDocumentTitle('Super Admin girişi | eBilet Store')
  const { superAdminLogin } = useAuth()

  const [state, submit, isPending] = useActionState(
    async (_previous: LoginState, formData: FormData) => {
      const usernameEntry = formData.get('username')
      const passwordEntry = formData.get('password')
      const username =
        typeof usernameEntry === 'string' ? usernameEntry.trim() : ''
      const password = typeof passwordEntry === 'string' ? passwordEntry : ''

      if (!username || !password) {
        return { error: 'İstifadəçi adı və şifrəni daxil edin.' }
      }

      try {
        await superAdminLogin(username, password)
        return initialState
      } catch (caught) {
        return {
          error:
            caught instanceof ApiError
              ? caught.message
              : 'Giriş mümkün olmadı. Bir azdan yenidən cəhd edin.',
        }
      }
    },
    initialState,
  )

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-[#f5f8ff] px-4 py-20 dark:bg-[#020a32]">
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" aria-label="Ana səhifə">
          <BrandLogo className="w-[148px]" />
        </Link>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-3xl border border-[#041780]/10 bg-white p-6 shadow-[0_30px_100px_rgba(4,23,128,0.14)] sm:p-8 dark:border-white/10 dark:bg-white/[0.055]">
        <span className="grid size-13 place-items-center rounded-2xl bg-[#041780] text-[#52d2e3]">
          <ShieldCheck size={26} weight="duotone" />
        </span>

        <p className="mt-5 text-[9px] font-bold tracking-[0.15em] text-[#059fd2] uppercase">
          Platform control
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.04em] text-[#041780] dark:text-white">
          Super Admin girişi
        </h1>
        <p className="mt-2 text-xs text-[#041780]/55 dark:text-white/50">
          Bu panel bütün təşkilatçıları, tədbirləri və maliyyəni idarə edir.
        </p>

        <form action={submit} className="mt-7 space-y-4">
          <label className="block">
            <span className="text-[11px] font-semibold text-[#041780]/70 dark:text-white/60">
              İstifadəçi adı
            </span>
            <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#041780]/12 bg-[#f5f8ff] px-3 dark:border-white/12 dark:bg-white/[0.04]">
              <User size={18} className="text-[#059fd2]" />
              <input
                name="username"
                autoComplete="username"
                required
                className="min-h-12 w-full bg-transparent text-sm text-[#041780] outline-none dark:text-white"
                placeholder="superadmin"
              />
            </span>
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-[#041780]/70 dark:text-white/60">
              Şifrə
            </span>
            <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#041780]/12 bg-[#f5f8ff] px-3 dark:border-white/12 dark:bg-white/[0.04]">
              <LockKey size={18} className="text-[#059fd2]" />
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="min-h-12 w-full bg-transparent text-sm text-[#041780] outline-none dark:text-white"
                placeholder="••••••••"
              />
            </span>
          </label>

          {state.error ? (
            <p
              role="alert"
              className="rounded-xl border border-[#041780]/12 bg-[#041780]/5 px-3 py-2.5 text-xs font-medium text-[#041780] dark:border-white/12 dark:bg-white/5 dark:text-white"
            >
              {state.error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0038a1] text-sm font-semibold text-white transition-colors hover:bg-[#059fd2] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Yoxlanılır...' : 'Panelə daxil ol'}
            <ArrowRight size={17} weight="bold" />
          </button>
        </form>
      </div>
    </main>
  )
}
