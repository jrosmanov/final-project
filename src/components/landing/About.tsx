'use client'

import {
  ArrowUpRight,
  CalendarDots,
  HandHeart,
  IdentificationBadge,
  LinkSimple,
  QrCode,
  ShieldStar,
  UserFocus,
  UserPlus,
} from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { Reveal } from '@/components/landing/Reveal'

const roles = [
  {
    name: 'Super Admin',
    description:
      'Bütün platformanı, icazələri və real vaxt göstəricilərini bir mərkəzdən idarə edir.',
    icon: ShieldStar,
    className: 'lg:col-span-7',
    visual: 'role-orbit',
  },
  {
    name: 'Organizer Admin',
    description:
      'Qeydiyyat axınını qurur, proqramı yeniləyir və iştirakçı təcrübəsini izləyir.',
    icon: CalendarDots,
    className: 'lg:col-span-5',
    visual: 'role-wave',
  },
  {
    name: 'Participant',
    description:
      'Fərdi profil, sürətli QR giriş və məqsədli tanışlıq sorğuları ilə tədbirdən daha çox nəticə alır.',
    icon: IdentificationBadge,
    className: 'lg:col-span-5',
    visual: 'role-scan',
  },
  {
    name: 'Guest',
    description:
      'Dəvət linki ilə saniyələr içində qeydiyyatdan keçir və proqramı dərhal görür.',
    icon: UserFocus,
    className: 'lg:col-span-3',
    visual: 'role-link',
  },
  {
    name: 'Supporter',
    description:
      'Brend görünürlüğünü, xüsusi keçidləri və tərəfdaş fəaliyyətini vahid paneldən izləyir.',
    icon: HandHeart,
    className: 'lg:col-span-4',
    visual: 'role-glow',
  },
] as const

const instantActions = [
  {
    title: 'QR ilə ani giriş',
    detail: 'Növbəsiz yoxlama və canlı iştirakçı sayı',
    icon: QrCode,
  },
  {
    title: 'Tanışlıq sorğuları',
    detail: 'Uyğun insanı tapın və görüş təyin edin',
    icon: UserPlus,
  },
  {
    title: 'Şirkətə özəl link',
    detail: 'Hər tərəfdaş üçün ölçülə bilən qeydiyyat axını',
    icon: LinkSimple,
  },
] as const

type Role = (typeof roles)[number]

function RoleCard({ role, index }: { role: Role; index: number }) {
  const reduceMotion = useReducedMotion()
  const Icon = role.icon

  return (
    <motion.article
      className={`role-card group border-line bg-surface/70 shadow-panel relative min-h-64 overflow-hidden rounded-[1.75rem] border p-6 backdrop-blur-xl sm:p-8 ${role.className}`}
      initial={reduceMotion ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.22 }}
      whileHover={reduceMotion ? undefined : { y: -8 }}
      transition={{
        duration: reduceMotion ? 0 : 0.55,
        delay: reduceMotion ? 0 : index * 0.055,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      <div className={`role-visual ${role.visual}`} aria-hidden="true" />
      <div className="relative flex h-full max-w-md flex-col justify-between gap-12">
        <span className="border-logo/25 bg-logo/10 text-logo group-hover:bg-logo grid size-12 place-items-center rounded-2xl border transition-colors group-hover:text-white">
          <Icon size={25} weight="duotone" />
        </span>
        <div>
          <h3 className="text-ink text-xl font-semibold sm:text-2xl">
            {role.name}
          </h3>
          <p className="text-muted mt-3 text-sm leading-7">
            {role.description}
          </p>
        </div>
      </div>
    </motion.article>
  )
}

export function About() {
  return (
    <section id="platforma" className="bg-canvas relative py-24 sm:py-32">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10">
        <Reveal className="max-w-3xl">
          <p className="text-logo text-sm font-semibold tracking-[0.16em] uppercase">
            Vahid ekosistem
          </p>
          <h2 className="font-display text-ink mt-4 text-4xl leading-tight font-semibold tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
            Hər rol öz axınında. Hamı eyni tədbirdə.
          </h2>
          <p className="text-muted mt-6 max-w-[62ch] text-base leading-8 sm:text-lg">
            TƏMAS təşkilatçını, iştirakçını və tərəfdaşı ayrı alətlərlə yormur.
            Hər kəs ehtiyacı olan görünüşü alır, məlumat isə bir yerdə qalır.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-4 lg:grid-cols-12">
          {roles.map((role, index) => (
            <RoleCard key={role.name} role={role} index={index} />
          ))}
        </div>

        <Reveal delay={0.08} className="mt-8">
          <div className="border-cyan/20 bg-deep shadow-glow grid overflow-hidden rounded-[1.75rem] border text-white md:grid-cols-3">
            {instantActions.map((action) => {
              const Icon = action.icon
              return (
                <a
                  key={action.title}
                  href="#elaqe"
                  className="group border-cyan/15 hover:bg-logo/15 flex items-start gap-4 border-b p-6 transition-colors sm:p-7 md:border-r md:border-b-0 md:last:border-r-0"
                >
                  <Icon
                    size={27}
                    weight="duotone"
                    className="text-cyan shrink-0"
                  />
                  <span>
                    <span className="flex items-center gap-2 font-semibold">
                      {action.title}
                      <ArrowUpRight
                        size={15}
                        weight="bold"
                        className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </span>
                    <span className="text-cyan/70 mt-2 block text-sm leading-6">
                      {action.detail}
                    </span>
                  </span>
                </a>
              )
            })}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
