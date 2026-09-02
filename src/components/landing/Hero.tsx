import { ArrowRight, Play } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { EventPass } from '@/components/landing/EventPass'
import { Reveal } from '@/components/landing/Reveal'

export function Hero() {
  return (
    <section
      id="hero"
      className="hero-ambient bg-canvas relative min-h-[calc(100dvh-4.5rem)] overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_38%,rgba(179,102,240,0.16),transparent_30%),radial-gradient(circle_at_15%_10%,rgba(179,102,240,0.14),transparent_28%)]" />
      <div className="relative mx-auto grid min-h-[calc(100dvh-4.5rem)] max-w-[1400px] items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1.04fr_0.96fr] lg:px-10 lg:py-16">
        <Reveal className="max-w-3xl">
          <h1 className="font-display text-ink max-w-[13ch] text-5xl leading-[1.02] font-semibold tracking-[-0.05em] sm:text-6xl lg:max-w-none lg:text-[4.35rem] xl:text-[4.8rem]">
            Tədbiri qurun.{' '}
            <span className="text-gradient-blue lg:block">
              Əlaqəni başladın.
            </span>
          </h1>
          <p className="text-muted mt-7 max-w-[58ch] text-base leading-8 sm:text-lg">
            Qeydiyyatdan QR girişinə, tanışlıq sorğularından analitikaya qədər
            bütün tədbir axını vahid platformada.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/register"
              className="primary-cta group from-deep to-brand shadow-glow border-cyan/25 inline-flex w-full items-center justify-center gap-2 rounded-full border bg-gradient-to-r px-7 py-4 font-semibold text-white transition-transform hover:-translate-y-1 active:translate-y-px sm:w-auto"
            >
              Tədbir yaradın
              <ArrowRight
                size={19}
                weight="bold"
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
            <Link
              to="/login"
              className="border-line bg-surface/65 text-ink hover:border-logo/60 hover:text-logo inline-flex w-full items-center justify-center gap-2 rounded-full border px-7 py-4 font-semibold backdrop-blur-xl transition-all active:translate-y-px sm:w-auto"
            >
              <Play size={18} weight="fill" />
              İştirak et
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.12} className="lg:justify-self-end">
          <EventPass />
        </Reveal>
      </div>
    </section>
  )
}
