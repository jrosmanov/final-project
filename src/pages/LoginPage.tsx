import { ArrowRight, At, LockKey, UsersThree } from '@phosphor-icons/react'
import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import loginIllustration from '@/assets/image/login-page-illustration.svg'
import { AuthShell } from '@/components/auth/AuthShell'
import { FormField } from '@/components/auth/FormField'
import { useAuth } from '@/hooks/useAuth'
import { useAuthForm } from '@/hooks/useAuthForm'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'
import { type LoginValues, validateLogin } from '@/utils/authValidation'

type LoginRole = 'participant' | 'supporter'

const INITIAL_VALUES: LoginValues = { username: '', password: '' }

const loginRoles: Array<{
  value: LoginRole
  label: string
  description: string
}> = [
  {
    value: 'participant',
    label: 'İştirakçı',
    description: 'Tədbir profiliniz və əlaqələriniz',
  },
  {
    value: 'supporter',
    label: 'Dəstəkçi',
    description: 'Tərəfdaş və sponsor paneliniz',
  },
]

export function LoginPage() {
  useDocumentTitle('Giriş | TƏMAS')
  const navigate = useNavigate()
  const { login, supporterLogin } = useAuth()
  const { values, errors, updateField, validateField, validateForm } =
    useAuthForm(INITIAL_VALUES, validateLogin)
  const [role, setRole] = useState<LoginRole>('participant')
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState('')
  const update = useCallback(
    <K extends keyof LoginValues>(field: K, value: LoginValues[K]) => {
      setSubmitted(false)
      updateField(field, value)
    },
    [updateField],
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError('')

    if (!validateForm()) {
      setSubmitted(false)
      return
    }

    setPending(true)
    try {
      if (role === 'supporter') {
        await supporterLogin(values.username.trim(), values.password)
        setSubmitted(true)
        void navigate('/supporter', { replace: true })
      } else {
        const account = await login(values.username.trim(), values.password)
        setSubmitted(true)
        const destination =
          account.type === 'user' ? `/${account.username}/dashboard` : '/'
        void navigate(destination, { replace: true })
      }
    } catch (caught) {
      setServerError(
        caught instanceof ApiError
          ? caught.message
          : 'Giriş mümkün olmadı. Bir azdan yenidən cəhd edin.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell
      title="Yenidən xoş gəldiniz."
      description="Rolunuzu seçin və tədbir şəbəkənizə təhlükəsiz şəkildə davam edin."
      image={loginIllustration}
      imageAlt="TƏMAS hesabına daxil olan istifadəçi illüstrasiyası"
      visualTitle="Əlaqələriniz qaldığı yerdən davam edir."
      visualDescription="Tədbir gündəliyinizə, görüş sorğularınıza və peşəkar şəbəkənizə bir girişlə çatın."
    >
      <form onSubmit={handleSubmit} noValidate>
        <div
          className="auth-role-tabs mb-5 grid grid-cols-2 rounded-2xl p-1.5"
          role="tablist"
          aria-label="Giriş rolu"
        >
          {loginRoles.map((item) => {
            const active = role === item.value
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active}
                onClick={() => {
                  setRole(item.value)
                  setSubmitted(false)
                }}
                className={`auth-login-tab rounded-xl px-3 py-2.5 text-left transition-[background-color,color,box-shadow] ${active ? 'text-deep bg-white shadow-[0_8px_24px_rgba(122,58,208,0.12)]' : 'text-brand/60 hover:text-deep'}`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <UsersThree size={18} weight={active ? 'fill' : 'regular'} />
                  {item.label}
                </span>
                <span className="mt-1 hidden text-[11px] leading-4 opacity-65 sm:block">
                  {item.description}
                </span>
              </button>
            )
          })}
        </div>

        <div className="space-y-0">
          <FormField
            label="İstifadəçi adı"
            name="username"
            value={values.username}
            onChange={(value) => update('username', value)}
            onBlur={() => validateField('username')}
            icon={<At size={20} />}
            error={errors.username}
            placeholder={
              role === 'participant'
                ? 'İştirakçı istifadəçi adınız'
                : 'Dəstəkçi ID və ya tokeni'
            }
            autoComplete="username"
            required
          />
          <FormField
            label="Şifrə"
            name="password"
            value={values.password}
            onChange={(value) => update('password', value)}
            onBlur={() => validateField('password')}
            icon={<LockKey size={20} />}
            error={errors.password}
            type="password"
            placeholder="Şifrənizi daxil edin"
            autoComplete="current-password"
            required
          />
        </div>

        <div className="mb-5 flex items-center justify-between gap-4 text-xs">
          <label className="auth-muted flex items-center gap-2">
            <input
              type="checkbox"
              name="remember"
              className="auth-checkbox size-4 rounded"
            />
            Məni yadda saxla
          </label>
          <button
            type="button"
            className="auth-link hover:text-logo font-semibold transition-colors"
          >
            Şifrəni unutmusunuz?
          </button>
        </div>

        {serverError ? (
          <div
            role="alert"
            className="border-brand/25 bg-brand/8 text-brand mb-4 rounded-2xl border px-4 py-3 text-sm font-medium"
          >
            {serverError}
          </div>
        ) : null}

        {submitted ? (
          <div
            role="status"
            className="auth-success mb-4 rounded-2xl border px-4 py-3 text-sm font-medium"
          >
            Giriş uğurlu oldu. Kabinetə yönləndirilirsiniz...
          </div>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="primary-cta from-deep to-brand group flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_36px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {role === 'participant'
            ? 'İştirakçı kimi daxil olun'
            : 'Dəstəkçi kimi daxil olun'}
          <ArrowRight
            size={18}
            weight="bold"
            className="transition-transform group-hover:translate-x-1"
          />
        </button>

        <p className="auth-muted pt-6 text-center text-sm">
          Hesabınız yoxdur?{' '}
          <Link
            to="/register"
            className="auth-link hover:text-logo decoration-logo font-semibold underline underline-offset-4 transition-colors"
          >
            Qeydiyyatdan keçin
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
