import { Briefcase, CaretDown } from '@phosphor-icons/react'
import { professionalRoles } from '@/data/professionalRoles'

interface RoleSelectorProps {
  value: string
  onChange: (value: string) => void
  error?: string
}

export function RoleSelector({ value, onChange, error }: RoleSelectorProps) {
  return (
    <div>
      <label
        htmlFor="register-professional-role"
        className="auth-label mb-1.5 block text-sm font-semibold"
      >
        İxtisas rolu <span className="text-logo">*</span>
      </label>
      <div
        className={`auth-field-shell relative flex min-h-13 items-center rounded-2xl border ${
          error
            ? 'border-logo shadow-[0_0_0_3px_rgba(179,102,240,0.12)]'
            : 'border-brand/20'
        }`}
      >
        <span
          className="auth-field-icon grid w-12 shrink-0 place-items-center"
          aria-hidden="true"
        >
          <Briefcase size={20} />
        </span>
        <select
          id="register-professional-role"
          name="role"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          aria-invalid={Boolean(error)}
          aria-describedby="register-professional-role-error"
          className="auth-field-control min-h-13 min-w-0 flex-1 appearance-none border-0 bg-transparent py-3 pr-11 text-sm outline-none"
        >
          <option value="" disabled>
            İxtisas rolunu seçin
          </option>
          {professionalRoles.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
        <CaretDown
          className="auth-field-icon pointer-events-none absolute right-4"
          size={18}
          aria-hidden="true"
        />
      </div>
      <p
        id="register-professional-role-error"
        className="text-logo mt-1 min-h-4 text-xs font-medium"
        aria-live="polite"
      >
        {error ?? ''}
      </p>
    </div>
  )
}
