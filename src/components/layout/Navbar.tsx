import { ArrowUpRight } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

export function Navbar() {
  return (
    <header className="border-line/70 bg-canvas/80 sticky top-0 z-40 border-b backdrop-blur-2xl">
      <nav
        className="mx-auto flex h-18 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-10"
        aria-label="Əsas naviqasiya"
      >
        <Link
          to="/"
          className="flex items-center"
          aria-label="eBilet Store ana səhifə"
        >
          <BrandLogo className="w-[148px]" />
        </Link>

        <div className="text-muted hidden items-center gap-7 text-sm font-medium lg:flex">
          <Link to="/#platforma" className="hover:text-logo transition-colors">
            Platforma
          </Link>
          <Link to="/#qiymetler" className="hover:text-logo transition-colors">
            Qiymətlər
          </Link>
          <Link to="/#elaqe" className="hover:text-logo transition-colors">
            Əlaqə
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            to="/register"
            className="primary-cta group from-deep to-brand shadow-brand/20 border-cyan/25 hidden items-center gap-2 rounded-full border bg-gradient-to-r px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-px sm:inline-flex"
          >
            <span className="hidden md:inline">Başla</span>
            <span className="md:hidden">Başla</span>
            <ArrowUpRight
              size={16}
              weight="bold"
              className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </nav>
    </header>
  )
}
