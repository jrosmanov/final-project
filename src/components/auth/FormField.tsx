import { Eye, EyeSlash } from '@phosphor-icons/react'
import { useId, useState, type ReactNode } from 'react'

interface FormFieldProps {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  icon: ReactNode
  error?: string
  type?: 'text' | 'email' | 'password' | 'number' | 'url'
  placeholder?: string
  autoComplete?: string
  required?: boolean
  min?: number
  max?: number
  maxLength?: number
}

export function FormField({
  label,
  name,
  value,
  onChange,
  onBlur,
  icon,
  error,
  type = 'text',
  placeholder,
  autoComplete,
  required = false,
  min,
  max,
  maxLength,
}: FormFieldProps) {
  const generatedId = useId()
  const inputId = `${name}-${generatedId}`
  const errorId = `${inputId}-error`
  const [showPassword, setShowPassword] = useState(false)
  const inputType = type === 'password' && showPassword ? 'text' : type

  return (
    <div>
      <label
        htmlFor={inputId}
        className="auth-label mb-1.5 block text-sm font-semibold"
      >
        {label}
        {required ? (
          <span className="text-logo ml-1" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div
        className={`auth-field-shell flex min-h-13 items-center rounded-2xl border ${
          error
            ? 'border-logo shadow-[0_0_0_3px_rgba(179,102,240,0.12)]'
            : 'border-brand/20'
        }`}
      >
        <span
          className="auth-field-icon grid w-12 shrink-0 place-items-center"
          aria-hidden="true"
        >
          {icon}
        </span>
        <input
          id={inputId}
          name={name}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          min={min}
          max={max}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="auth-field-control min-w-0 flex-1 border-0 bg-transparent py-3 pr-4 text-sm outline-none"
        />
        {type === 'password' ? (
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="auth-field-icon hover:text-logo mr-2 grid size-10 place-items-center rounded-xl transition-colors"
            aria-label={showPassword ? 'Şifrəni gizlət' : 'Şifrəni göstər'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeSlash size={20} /> : <Eye size={20} />}
          </button>
        ) : null}
      </div>
      <p
        id={errorId}
        className="text-logo mt-1 min-h-4 text-xs font-medium"
        aria-live="polite"
      >
        {error ?? ''}
      </p>
    </div>
  )
}
