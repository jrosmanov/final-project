import type { FormErrors } from '@/hooks/useAuthForm'
import { professionalRoles } from '@/data/professionalRoles'
import { FULL_NAME_MAX_LENGTH } from '@/utils/constants'

export interface RegisterValues extends Record<string, string> {
  nameSurname: string
  username: string
  email: string
  password: string
  age: string
  linkedin: string
  github: string
  instagram: string
  facebook: string
  role: string
  bio: string
}

export interface LoginValues extends Record<string, string> {
  username: string
  password: string
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._]{3,24}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidUrl(value: string, requiredHost?: string) {
  try {
    const url = new URL(value)
    const hasValidProtocol =
      url.protocol === 'https:' || url.protocol === 'http:'
    return (
      hasValidProtocol && (!requiredHost || url.hostname.includes(requiredHost))
    )
  } catch {
    return false
  }
}

export function validateRegister(values: RegisterValues) {
  const errors: FormErrors<RegisterValues> = {}
  const fullNameParts = values.nameSurname.trim().split(/\s+/)

  if (values.nameSurname.length > FULL_NAME_MAX_LENGTH) {
    errors.nameSurname = 'Ad və soyad ən çox 40 simvol ola bilər.'
  } else if (fullNameParts.length < 2) {
    errors.nameSurname = 'Ad və soyadınızı birlikdə daxil edin.'
  }
  if (!USERNAME_PATTERN.test(values.username)) {
    errors.username = '3-24 simvol, yalnız hərf, rəqəm, nöqtə və alt xətt.'
  }
  if (!values.email.trim()) {
    errors.email = 'Email ünvanınızı daxil edin.'
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Düzgün email ünvanı daxil edin.'
  }
  if (
    values.password.length < 8 ||
    !/[a-zA-Z]/.test(values.password) ||
    !/\d/.test(values.password)
  ) {
    errors.password = 'Ən az 8 simvol, bir hərf və bir rəqəm istifadə edin.'
  }

  const age = Number(values.age)
  if (!Number.isInteger(age) || age < 16 || age > 100) {
    errors.age = '16-100 aralığında düzgün yaş daxil edin.'
  }
  if (!isValidUrl(values.linkedin, 'linkedin.com')) {
    errors.linkedin = 'Düzgün LinkedIn profil linki daxil edin.'
  }

  const optionalLinks: Array<
    keyof Pick<RegisterValues, 'github' | 'instagram' | 'facebook'>
  > = ['github', 'instagram', 'facebook']
  optionalLinks.forEach((field) => {
    if (values[field] && !isValidUrl(values[field])) {
      errors[field] = 'Link http:// və ya https:// ilə başlamalıdır.'
    }
  })

  if (!professionalRoles.some((role) => role === values.role)) {
    errors.role = 'İxtisas rolunuzu seçin.'
  }
  if (values.bio.trim().length < 20) {
    errors.bio = 'Özünüz haqqında ən az 20 simvol yazın.'
  }

  return errors
}

export function validateLogin(values: LoginValues) {
  const errors: FormErrors<LoginValues> = {}
  if (!values.username.trim())
    errors.username = 'İstifadəçi adınızı daxil edin.'
  if (!values.password) errors.password = 'Şifrənizi daxil edin.'
  return errors
}
