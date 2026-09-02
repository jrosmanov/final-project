'use client'

import { ArrowRight, CheckCircle, Sparkle } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { Reveal } from '@/components/landing/Reveal'

const plans = [
  {
    name: 'Starter',
    price: '49 ₼',
    period: '/ tədbir',
    description: 'Kiçik görüşlər və ilk tədbirini quran komandalar üçün.',
    features: [
      '150 iştirakçı',
      'QR qeydiyyat',
      'Hazır tədbir səhifəsi',
      'E-poçt dəstəyi',
    ],
    cta: 'Starter seçin',
    featured: false,
    className: 'xl:col-span-3 xl:mt-10',
  },
  {
    name: 'Professional',
    price: '129 ₼',
    period: '/ tədbir',
    description: 'Şəbəkələşməni və komanda idarəsini birlikdə istəyənlər üçün.',
    features: [
      '1 200 iştirakçı',
      'Ağıllı tanışlıq sorğuları',
      'Komanda rolları',
      'Canlı analitika',
      'Şirkətə özəl keçidlər',
    ],
    cta: 'Professional seçin',
    featured: true,
    className: 'xl:col-span-5',
  },
  {
    name: 'Enterprise',
    price: 'Fərdi',
    period: '',
    description:
      'Çoxsaylı tədbirlər, xüsusi inteqrasiyalar və tam nəzarət üçün.',
    features: [
      'Limitsiz tədbir seriyası',
      'SSO və xüsusi inteqrasiyalar',
      'Ayrılmış uğur meneceri',
      'Fərdi hesabatlar',
    ],
    cta: 'Görüş təyin edin',
    featured: false,
    className: 'xl:col-span-4 xl:mt-5',
  },
] as const

export function Pricing() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="qiymetler" className="pricing-ambient relative py-24 sm:py-32">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="font-display text-ink text-4xl leading-tight font-semibold tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
            Tədbiriniz böyüdükcə planınız da böyüsün.
          </h2>
          <p className="text-muted mx-auto mt-6 max-w-[58ch] text-base leading-8 sm:text-lg">
            Gizli ödəniş yoxdur. Ehtiyacınıza uyğun planı seçin və növbəti
            tədbirinizi dəqiq idarə edin.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-5 xl:grid-cols-12 xl:items-start">
          {plans.map((plan, index) => (
            <motion.article
              key={plan.name}
              className={`pricing-card relative overflow-hidden rounded-[1.75rem] border p-6 backdrop-blur-2xl sm:p-8 ${plan.featured ? 'border-logo/55 from-logo via-brand to-deep shadow-glow bg-gradient-to-br text-white' : 'border-line bg-surface/75 text-ink shadow-panel'} ${plan.className}`}
              initial={reduceMotion ? false : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              whileHover={reduceMotion ? undefined : { y: -9, scale: 1.01 }}
              transition={{
                duration: reduceMotion ? 0 : 0.55,
                delay: reduceMotion ? 0 : index * 0.07,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              {plan.featured ? (
                <div className="border-cyan/30 bg-cyan/15 text-cyan mb-7 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold">
                  <Sparkle size={15} weight="fill" />
                  Ən çox seçilən
                </div>
              ) : null}

              <h3 className="text-xl font-semibold">{plan.name}</h3>
              <div className="mt-5 flex items-end gap-2">
                <span className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
                  {plan.price}
                </span>
                {plan.period ? (
                  <span
                    className={
                      plan.featured ? 'text-cyan/75 mb-1' : 'text-muted mb-1'
                    }
                  >
                    {plan.period}
                  </span>
                ) : null}
              </div>
              <p
                className={`mt-5 min-h-18 text-sm leading-7 ${plan.featured ? 'text-cyan/90' : 'text-muted'}`}
              >
                {plan.description}
              </p>

              <ul className="mt-7 space-y-4">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <CheckCircle
                      size={19}
                      weight="fill"
                      className={
                        plan.featured
                          ? 'text-cyan mt-0.5 shrink-0'
                          : 'text-logo mt-0.5 shrink-0'
                      }
                    />
                    <span
                      className={plan.featured ? 'text-white/85' : 'text-muted'}
                    >
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href="#elaqe"
                className={`group mt-9 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold transition-all active:translate-y-px ${plan.featured ? 'bg-cyan text-deep hover:bg-white' : 'border-line bg-canvas/70 text-ink hover:border-logo/60 hover:text-logo border'}`}
              >
                {plan.cta}
                <ArrowRight
                  size={17}
                  weight="bold"
                  className="transition-transform group-hover:translate-x-1"
                />
              </a>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}
