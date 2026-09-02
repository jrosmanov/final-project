import { ArrowLeft, ShieldCheck } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

interface AuthShellProps {
  title: string
  description: string
  image: string
  imageAlt: string
  visualTitle: string
  visualDescription: string
  children: ReactNode
}

export function AuthShell({
  title,
  description,
  image,
  imageAlt,
  visualTitle,
  visualDescription,
  children,
}: AuthShellProps) {
  const reduceMotion = useReducedMotion()

  return (
    <main className="auth-page bg-canvas min-h-[100dvh] lg:grid lg:grid-cols-2">
      <section className="relative flex min-h-[100dvh] items-center px-5 py-8 sm:px-10 lg:px-12 xl:px-20">
        <div className="mx-auto w-full max-w-[640px]">
          <div className="mb-10 flex items-center justify-between gap-4">
            <Link
              to="/"
              className="group inline-flex items-center font-semibold"
              aria-label="Ana səhifəyə qayıt"
            >
              <BrandLogo className="w-[152px]" />
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link
                to="/"
                className="auth-muted hover:text-logo inline-flex items-center gap-2 text-xs font-semibold transition-colors"
              >
                <ArrowLeft size={16} weight="bold" />
                <span className="hidden sm:inline">Ana səhifə</span>
              </Link>
            </div>
          </div>

          <header className="mb-8 max-w-xl">
            <div className="text-logo mb-4 flex items-center gap-2 text-xs font-semibold tracking-[0.13em] uppercase">
              <ShieldCheck size={19} weight="fill" />
              Təhlükəsiz hesab girişi
            </div>
            <h1 className="auth-title text-4xl leading-[1.08] font-semibold tracking-[-0.04em] sm:text-5xl">
              {title}
            </h1>
            <p className="auth-muted mt-4 max-w-[56ch] text-sm leading-6 sm:text-base">
              {description}
            </p>
          </header>

          {children}
        </div>
      </section>

      <aside className="auth-visual relative min-h-[340px] overflow-hidden lg:sticky lg:top-0 lg:h-[100dvh]">
        <div className="relative flex h-full min-h-[340px] flex-col justify-between p-7 sm:p-10 lg:p-10 xl:p-12">
          <div className="auth-visual-badge w-fit rounded-2xl border px-4 py-2.5 text-xs font-semibold">
            TƏMAS Identity
          </div>

          <motion.img
            src={image}
            alt={imageAlt}
            className="auth-illustration mx-auto my-3 w-[108%] max-w-[720px] object-contain lg:my-0"
            animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
            transition={
              reduceMotion
                ? undefined
                : { duration: 6, repeat: Infinity, ease: 'easeInOut' }
            }
          />

          <div className="auth-visual-copy max-w-lg">
            <h2 className="text-2xl leading-tight font-semibold tracking-[-0.025em] sm:text-3xl">
              {visualTitle}
            </h2>
            <p className="mt-3 max-w-[48ch] text-sm leading-6">
              {visualDescription}
            </p>
          </div>
        </div>
      </aside>
    </main>
  )
}
