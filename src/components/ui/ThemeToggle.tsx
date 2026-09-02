import { MoonStars, Sun } from '@phosphor-icons/react'
import { useAppContext } from '@/hooks/useAppContext'

export function ThemeToggle() {
  const { theme, toggleTheme } = useAppContext()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      className="border-line bg-surface/70 text-ink hover:border-logo/60 hover:text-logo grid size-10 place-items-center rounded-full border backdrop-blur transition-all active:scale-95"
      onClick={toggleTheme}
      aria-label={`${isDark ? 'Açıq' : 'Tünd'} rejimə keç`}
      title={`${isDark ? 'Açıq' : 'Tünd'} rejimə keç`}
    >
      {isDark ? (
        <Sun size={18} weight="bold" />
      ) : (
        <MoonStars size={18} weight="bold" />
      )}
    </button>
  )
}
