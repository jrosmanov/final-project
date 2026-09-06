import {
  ArrowRight,
  IdentificationCard,
  LockKey,
  Scan,
  ShieldCheck,
} from '@phosphor-icons/react'
import { useActionState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

interface SupporterLoginState {
  error: string
}

const initialState: SupporterLoginState = { error: '' }

export function SupporterLoginPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { supporterSession, supporterLogin } = useCompanyPortal()
  useDocumentTitle('Dəstəkçi girişi | eBilet Store')

  const [loginState, submitLogin, isPending] = useActionState(
    async (_previousState: SupporterLoginState, formData: FormData) => {
      const idEntry = formData.get('supporterId')
      const passwordEntry = formData.get('password')
      const supporterId = typeof idEntry === 'string' ? idEntry.trim() : ''
      const password = typeof passwordEntry === 'string' ? passwordEntry : ''

      if (!supporterId || !password) {
        return { error: 'Dəstəkçi ID-si və şifrəni daxil edin.' }
      }

      if (!(await supporterLogin(supporterId, password))) {
        return { error: 'Dəstəkçi ID-si və ya şifrə yanlışdır.' }
      }

      void navigate('/supporter/dashboard', { replace: true })
      return initialState
    },
    initialState,
  )

  if (supporterSession) return <Navigate to="/supporter/dashboard" replace />

  return (
    <main className="supporter-login-page bg-canvas relative grid min-h-[100dvh] place-items-center overflow-hidden px-4 py-24">
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" aria-label="Ana səhifə">
          <BrandLogo className="w-[148px]" />
        </Link>
        <ThemeToggle />
      </div>

      <div className="relative z-[1] w-full max-w-md">
        <div className="border-line/30 bg-surface/92 rounded-3xl border p-5 shadow-[0_30px_100px_rgba(4,23,128,0.2)] backdrop-blur-2xl sm:p-8">
          <span className="bg-deep text-cyan grid size-13 place-items-center rounded-2xl">
            <Scan size={26} weight="duotone" />
          </span>
          <p className="text-accent mt-5 text-[9px] font-bold tracking-[0.15em] uppercase">
            Gate operations
          </p>
          <h1 className="text-ink mt-2 text-3xl font-bold tracking-[-0.05em]">
            Dəstəkçi girişi
          </h1>
          <p className="text-muted mt-2 text-sm leading-6">
            Check-in panelinə keçmək üçün administratorun yaratdığı məlumatları
            daxil edin.
          </p>

          <form action={submitLogin} className="mt-7 space-y-4">
            <label className="block">
              <span className="company-field-label">Dəstəkçi ID</span>
              <span className="border-line/40 bg-canvas/55 focus-within:border-accent flex min-h-13 items-center gap-3 rounded-2xl border px-4 transition-colors">
                <IdentificationCard className="text-accent" size={20} />
                <input
                  name="supporterId"
                  defaultValue={searchParams.get('id') ?? ''}
                  className="text-ink placeholder:text-muted/45 min-w-0 flex-1 bg-transparent text-sm outline-none"
                  placeholder="SUP-1042"
                  autoComplete="username"
                  required
                />
              </span>
            </label>
            <label className="block">
              <span className="company-field-label">Şifrə</span>
              <span className="border-line/40 bg-canvas/55 focus-within:border-accent flex min-h-13 items-center gap-3 rounded-2xl border px-4 transition-colors">
                <LockKey className="text-accent" size={20} />
                <input
                  name="password"
                  type="password"
                  className="text-ink placeholder:text-muted/45 min-w-0 flex-1 bg-transparent text-sm outline-none"
                  placeholder="Təyin edilmiş şifrə"
                  autoComplete="current-password"
                  required
                />
              </span>
            </label>

            {loginState.error ? (
              <p
                className="rounded-xl border border-red-500/25 bg-red-500/8 px-3 py-2.5 text-xs font-medium text-red-600 dark:text-red-300"
                role="alert"
              >
                {loginState.error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isPending}
              className="from-deep to-accent flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 text-sm font-bold text-white shadow-[0_16px_40px_rgba(4,23,128,0.25)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {isPending ? 'Giriş yoxlanılır…' : 'Check-in panelinə daxil ol'}
              <ArrowRight size={18} weight="bold" />
            </button>
          </form>

          <div className="border-cyan/30 bg-cyan/8 mt-6 rounded-2xl border p-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="text-accent mt-0.5 shrink-0"
                size={17}
                weight="fill"
              />
              <div>
                <p className="text-ink text-[10px] font-bold">
                  Demo giriş məlumatı
                </p>
                <p className="text-muted mt-1 font-mono text-[9px] leading-4">
                  demo-support-tech-001 / Demo123!
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
