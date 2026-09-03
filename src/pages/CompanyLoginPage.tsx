import {
  ArrowRight,
  Buildings,
  CheckCircle,
  EnvelopeSimple,
  LockKey,
  ShieldCheck,
} from '@phosphor-icons/react'
import { useActionState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'

interface LoginActionState {
  error: string
}

const initialLoginState: LoginActionState = { error: '' }

export function CompanyLoginPage() {
  const navigate = useNavigate()
  const { session, login } = useCompanyPortal()
  useDocumentTitle('Şirkət girişi | eBilet Store')

  const [loginState, submitLogin, isPending] = useActionState(
    async (_previousState: LoginActionState, formData: FormData) => {
      const emailEntry = formData.get('email')
      const passwordEntry = formData.get('password')
      const identifier = typeof emailEntry === 'string' ? emailEntry.trim() : ''
      const password = typeof passwordEntry === 'string' ? passwordEntry : ''

      if (!identifier) {
        return { error: 'Login ID və ya korporativ e-poçt daxil edin.' }
      }
      if (password.length < 6) {
        return { error: 'Şifrə ən azı 6 simvoldan ibarət olmalıdır.' }
      }

      try {
        const username = await login(identifier, password)
        void navigate(`/${username}/dashboard`, { replace: true })
        return initialLoginState
      } catch (caught) {
        return {
          error:
            caught instanceof ApiError
              ? caught.message
              : 'Giriş mümkün olmadı. Bir azdan yenidən cəhd edin.',
        }
      }
    },
    initialLoginState,
  )

  if (session) return <Navigate to={`/${session.username}/dashboard`} replace />

  return (
    <main className="company-login-page bg-canvas relative min-h-[100dvh] overflow-hidden">
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link to="/" aria-label="Ana səhifəyə qayıt">
          <BrandLogo className="w-[148px] sm:w-[168px]" />
        </Link>
        <ThemeToggle />
      </div>

      <div className="grid min-h-[100dvh] lg:grid-cols-[minmax(0,0.92fr)_minmax(520px,1.08fr)]">
        <section className="relative hidden overflow-hidden bg-[#041780] px-10 py-32 text-white lg:flex lg:flex-col lg:justify-end xl:px-16">
          <div className="company-login-grid absolute inset-0 opacity-45" />
          <div className="border-cyan/18 absolute top-32 right-14 size-44 rounded-full border shadow-[0_0_0_52px_rgba(82,210,227,0.04),0_0_0_104px_rgba(82,210,227,0.025)]" />
          <div className="relative z-10 max-w-xl">
            <span className="border-cyan/30 bg-cyan/10 text-cyan inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-[0.13em] uppercase">
              <span className="bg-cyan size-1.5 animate-pulse rounded-full motion-reduce:animate-none" />
              Organization control room
            </span>
            <h1 className="mt-6 text-4xl leading-[1.08] font-bold tracking-[-0.055em] xl:text-5xl">
              Tədbirin bütün ritmi,
              <span className="text-cyan mt-1 block">
                bir idarəetmə mərkəzində.
              </span>
            </h1>
            <p className="mt-5 max-w-[52ch] text-sm leading-7 text-white/64">
              Qeydiyyatdan giriş qapısına qədər komandanızın işini, iştirakçı
              axınını və tədbir nəticələrini real vaxtda idarə edin.
            </p>

            <div className="mt-10 grid grid-cols-3 gap-3">
              {[
                ['12.4K', 'İllik qeydiyyat'],
                ['94%', 'Check-in sürəti'],
                ['6', 'Aktiv tədbir'],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-white/10 bg-white/6 p-4 backdrop-blur"
                >
                  <p className="text-xl font-bold text-white">{value}</p>
                  <p className="mt-1 text-[9px] leading-4 text-white/42">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-4 pt-28 pb-10 sm:px-8 lg:px-12 lg:pt-24">
          <div className="w-full max-w-lg">
            <div>
              <span className="border-accent/25 bg-accent/8 text-brand inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-[0.1em] uppercase">
                <Buildings size={15} weight="fill" />
                Şirkət və təşkilatçı girişi
              </span>
              <h2 className="text-ink mt-5 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
                İdarəetməyə davam edin
              </h2>
              <p className="text-muted mt-3 text-sm leading-6">
                Korporativ hesabınızla daxil olun və tədbir əməliyyatlarını
                idarə edin.
              </p>
            </div>

            <form action={submitLogin} className="mt-8 space-y-4">
              <label className="block">
                <span className="text-ink mb-2 block text-xs font-semibold">
                  Login ID və ya korporativ e-poçt
                </span>
                <span className="border-line/40 bg-surface focus-within:border-accent focus-within:ring-accent/12 flex min-h-13 items-center gap-3 rounded-2xl border px-4 transition focus-within:ring-4">
                  <EnvelopeSimple className="text-accent" size={19} />
                  <input
                    type="text"
                    name="email"
                    autoComplete="username"
                    placeholder="company.admin və ya admin@company.az"
                    className="text-ink placeholder:text-muted/45 min-w-0 flex-1 bg-transparent text-sm outline-none"
                    required
                  />
                </span>
              </label>

              <label className="block">
                <span className="text-ink mb-2 block text-xs font-semibold">
                  Şifrə
                </span>
                <span className="border-line/40 bg-surface focus-within:border-accent focus-within:ring-accent/12 flex min-h-13 items-center gap-3 rounded-2xl border px-4 transition focus-within:ring-4">
                  <LockKey className="text-accent" size={19} />
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    placeholder="Ən azı 6 simvol"
                    className="text-ink placeholder:text-muted/45 min-w-0 flex-1 bg-transparent text-sm outline-none"
                    required
                    minLength={6}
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
                className="from-deep via-brand to-accent flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 text-sm font-bold text-white shadow-[0_16px_36px_rgba(4,23,128,0.24)] transition-[transform,box-shadow,opacity] hover:-translate-y-0.5 hover:shadow-[0_20px_46px_rgba(4,23,128,0.32)] active:translate-y-0 disabled:opacity-60"
              >
                {isPending ? 'Giriş yoxlanılır…' : 'Şirkət panelinə daxil ol'}
                <ArrowRight size={18} weight="bold" />
              </button>
            </form>

            <div className="text-muted mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="text-accent" size={15} weight="fill" />
                Qorunan giriş
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle className="text-accent" size={15} weight="fill" />
                Quraşdırma tələb etmir
              </span>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
