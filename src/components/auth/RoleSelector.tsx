import { Code, Palette, Strategy } from '@phosphor-icons/react'

const roles = [
  { value: 'developer', label: 'Developer', icon: Code },
  { value: 'pm', label: 'PM', icon: Strategy },
  { value: 'designer', label: 'Designer', icon: Palette },
]

interface RoleSelectorProps {
  value: string
  onChange: (value: string) => void
  error?: string
}

export function RoleSelector({ value, onChange, error }: RoleSelectorProps) {
  return (
    <fieldset>
      <legend className="auth-label mb-1.5 text-sm font-semibold">
        İxtisas rolu <span className="text-logo">*</span>
      </legend>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {roles.map(({ value: roleValue, label, icon: Icon }) => {
          const selected = value === roleValue
          return (
            <label
              key={roleValue}
              data-selected={selected}
              className={`auth-role-card flex min-h-18 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 text-center text-xs font-semibold transition-[border-color,background-color,transform,box-shadow] hover:-translate-y-0.5 ${
                selected
                  ? 'border-logo bg-logo/10 text-logo shadow-[0_10px_28px_rgba(179,102,240,0.14)]'
                  : 'border-brand/15 text-brand/65 hover:border-cyan'
              }`}
            >
              <input
                type="radio"
                name="role"
                value={roleValue}
                checked={selected}
                onChange={() => onChange(roleValue)}
                className="sr-only"
              />
              <Icon size={22} weight={selected ? 'fill' : 'regular'} />
              {label}
            </label>
          )
        })}
      </div>
      <p
        className="text-logo mt-1 min-h-4 text-xs font-medium"
        aria-live="polite"
      >
        {error ?? ''}
      </p>
    </fieldset>
  )
}
