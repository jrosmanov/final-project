import {
  ArrowRight,
  At,
  CalendarBlank,
  CaretDown,
  EnvelopeSimple,
  FacebookLogo,
  GithubLogo,
  InstagramLogo,
  LinkedinLogo,
  LockKey,
  NotePencil,
  UserCircle,
} from '@phosphor-icons/react'
import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import registerIllustration from '@/assets/image/register-page-illustration.svg'
import { AuthShell } from '@/components/auth/AuthShell'
import { FormField } from '@/components/auth/FormField'
import { RoleSelector } from '@/components/auth/RoleSelector'
import { useAuth } from '@/hooks/useAuth'
import { useAuthForm } from '@/hooks/useAuthForm'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError } from '@/services/api'
import { type RegisterValues, validateRegister } from '@/utils/authValidation'
import { FULL_NAME_MAX_LENGTH } from '@/utils/constants'

const INITIAL_VALUES: RegisterValues = {
  nameSurname: '',
  username: '',
  email: '',
  password: '',
  age: '',
  linkedin: '',
  github: '',
  instagram: '',
  facebook: '',
  role: '',
  bio: '',
}

export function RegisterPage() {
  useDocumentTitle('Qeydiyyat | TƏMAS')
  const { values, errors, updateField, validateField, validateForm } =
    useAuthForm(INITIAL_VALUES, validateRegister)
  const navigate = useNavigate()
  const { register } = useAuth()
  const [showSocials, setShowSocials] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState('')
  const update = useCallback(
    <K extends keyof RegisterValues>(field: K, value: RegisterValues[K]) => {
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
      const account = await register({
        nameSurname: values.nameSurname.trim(),
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
        age: values.age,
        role: values.role,
        bio: values.bio.trim(),
        linkedin: values.linkedin.trim(),
        github: values.github.trim(),
        instagram: values.instagram.trim(),
        facebook: values.facebook.trim(),
      })
      setSubmitted(true)
      const username =
        account.type === 'user' ? account.username : values.username.trim()
      void navigate(`/${username}/dashboard`, { replace: true })
    } catch (caught) {
      setServerError(
        caught instanceof ApiError
          ? caught.message
          : 'Qeydiyyat tamamlanmadı. Bir azdan yenidən cəhd edin.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell
      title="Şəbəkənizi bir hesabla başladın."
      description="Profilinizi yaradın, tədbir icmasına qoşulun və doğru insanlarla daha sürətli əlaqə qurun."
      image={registerIllustration}
      imageAlt="TƏMAS platformasında profil yaradan iştirakçı illüstrasiyası"
      visualTitle="Profiliniz tədbirdə ilk təqdimatınızdır."
      visualDescription="İxtisasınızı və peşəkar keçidlərinizi paylaşın, uyğun iştirakçılar sizi daha asan tapsın."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-0">
        <div className="grid gap-x-4 sm:grid-cols-[1fr_0.42fr]">
          <FormField
            label="Ad / Soyad"
            name="name/surname"
            value={values.nameSurname}
            onChange={(value) => update('nameSurname', value)}
            onBlur={() => validateField('nameSurname')}
            icon={<UserCircle size={21} />}
            error={errors.nameSurname}
            placeholder="Aylin Məmmədli"
            autoComplete="name"
            maxLength={FULL_NAME_MAX_LENGTH}
            required
          />
          <FormField
            label="Yaş"
            name="age"
            value={values.age}
            onChange={(value) => update('age', value)}
            onBlur={() => validateField('age')}
            icon={<CalendarBlank size={20} />}
            error={errors.age}
            type="number"
            placeholder="24"
            min={16}
            max={100}
            required
          />
        </div>

        <div className="grid gap-x-4 sm:grid-cols-2">
          <FormField
            label="İstifadəçi adı"
            name="username"
            value={values.username}
            onChange={(value) => update('username', value)}
            onBlur={() => validateField('username')}
            icon={<At size={20} />}
            error={errors.username}
            placeholder="aylin.mm"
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
            placeholder="Minimum 8 simvol"
            autoComplete="new-password"
            required
          />
        </div>

        <FormField
          label="Email"
          name="email"
          value={values.email}
          onChange={(value) => update('email', value)}
          onBlur={() => validateField('email')}
          icon={<EnvelopeSimple size={20} />}
          error={errors.email}
          type="email"
          placeholder="example@gmail.com"
          autoComplete="email"
          required
        />

        <FormField
          label="LinkedIn profili"
          name="linkedin"
          value={values.linkedin}
          onChange={(value) => update('linkedin', value)}
          onBlur={() => validateField('linkedin')}
          icon={<LinkedinLogo size={20} />}
          error={errors.linkedin}
          type="url"
          placeholder="https://linkedin.com/in/..."
          autoComplete="url"
          required
        />

        <RoleSelector
          value={values.role}
          onChange={(value) => update('role', value)}
          error={errors.role}
        />

        <div>
          <label
            htmlFor="register-bio"
            className="auth-label mb-1.5 block text-sm font-semibold"
          >
            Qısa bio <span className="text-logo">*</span>
          </label>
          <div
            className={`auth-field-shell flex rounded-2xl border ${errors.bio ? 'border-logo shadow-[0_0_0_3px_rgba(179,102,240,0.12)]' : 'border-brand/20'}`}
          >
            <span
              className="auth-field-icon flex w-12 shrink-0 justify-center pt-3.5"
              aria-hidden="true"
            >
              <NotePencil size={20} />
            </span>
            <textarea
              id="register-bio"
              name="bio"
              value={values.bio}
              onChange={(event) => update('bio', event.target.value)}
              onBlur={() => validateField('bio')}
              placeholder="Nə üzərində işlədiyinizi və kimlərlə tanış olmaq istədiyinizi yazın."
              maxLength={280}
              rows={4}
              required
              aria-invalid={Boolean(errors.bio)}
              aria-describedby="register-bio-help"
              className="auth-field-control min-h-24 flex-1 resize-y border-0 bg-transparent py-3 pr-4 text-sm leading-6 outline-none"
            />
          </div>
          <div
            id="register-bio-help"
            className="mt-1 flex min-h-4 justify-between gap-4 text-xs"
          >
            <span className="text-logo font-medium" aria-live="polite">
              {errors.bio ?? ''}
            </span>
            <span className="auth-muted shrink-0">{values.bio.length}/280</span>
          </div>
        </div>

        <div className="auth-divider border-t pt-1">
          <button
            type="button"
            onClick={() => setShowSocials((current) => !current)}
            className="auth-muted hover:text-logo flex w-full items-center justify-between py-2.5 text-left text-sm font-semibold transition-colors"
            aria-expanded={showSocials}
            aria-controls="optional-social-links"
          >
            Digər sosial keçidlər{' '}
            <span className="auth-muted text-xs font-normal">İstəyə bağlı</span>
            <CaretDown
              size={18}
              className={`transition-transform ${showSocials ? 'rotate-180' : ''}`}
            />
          </button>
          {showSocials ? (
            <div
              id="optional-social-links"
              className="grid gap-x-3 sm:grid-cols-3"
            >
              <FormField
                label="GitHub"
                name="github"
                value={values.github}
                onChange={(value) => update('github', value)}
                onBlur={() => validateField('github')}
                icon={<GithubLogo size={19} />}
                error={errors.github}
                type="url"
                placeholder="github.com/..."
              />
              <FormField
                label="Instagram"
                name="instagram"
                value={values.instagram}
                onChange={(value) => update('instagram', value)}
                onBlur={() => validateField('instagram')}
                icon={<InstagramLogo size={19} />}
                error={errors.instagram}
                type="url"
                placeholder="instagram.com/..."
              />
              <FormField
                label="Facebook"
                name="facebook"
                value={values.facebook}
                onChange={(value) => update('facebook', value)}
                onBlur={() => validateField('facebook')}
                icon={<FacebookLogo size={19} />}
                error={errors.facebook}
                type="url"
                placeholder="facebook.com/..."
              />
            </div>
          ) : null}
        </div>

        {serverError ? (
          <div
            role="alert"
            className="border-brand/25 bg-brand/8 text-brand rounded-2xl border px-4 py-3 text-sm font-medium"
          >
            {serverError}
          </div>
        ) : null}

        {submitted ? (
          <div
            role="status"
            className="auth-success rounded-2xl border px-4 py-3 text-sm font-medium"
          >
            Hesabınız yaradıldı. Kabinetə yönləndirilirsiniz...
          </div>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="primary-cta from-deep to-brand group mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_36px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Hesab yaradın
          <ArrowRight
            size={18}
            weight="bold"
            className="transition-transform group-hover:translate-x-1"
          />
        </button>

        <p className="auth-muted pt-4 text-center text-sm">
          Artıq hesabınız var?{' '}
          <Link
            to="/login"
            className="auth-link hover:text-logo decoration-logo font-semibold underline underline-offset-4 transition-colors"
          >
            Giriş edin
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
