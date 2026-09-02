'use client'

import { CheckCircle, MapPin, QrCode, WifiHigh } from '@phosphor-icons/react'
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import type { PointerEvent } from 'react'

export function EventPass() {
  const reduceMotion = useReducedMotion()
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const smoothX = useSpring(pointerX, { stiffness: 150, damping: 20 })
  const smoothY = useSpring(pointerY, { stiffness: 150, damping: 20 })
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-8, 8])
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [7, -7])

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion) return
    const bounds = event.currentTarget.getBoundingClientRect()
    pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5)
    pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5)
  }

  function handlePointerLeave() {
    pointerX.set(0)
    pointerY.set(0)
  }

  return (
    <div
      className="relative mx-auto w-full max-w-[500px] px-6 py-10 [perspective:1200px] sm:px-10"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="bg-cyan/20 absolute top-[12%] right-[3%] size-32 rounded-full blur-3xl" />
      <div className="bg-logo/20 absolute bottom-[8%] left-[3%] size-44 rounded-full blur-3xl" />

      <motion.div
        className="relative mx-auto w-full max-w-[380px] will-change-transform"
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        animate={reduceMotion ? undefined : { y: [0, -12, 0] }}
        transition={
          reduceMotion
            ? undefined
            : { duration: 5.5, repeat: Infinity, ease: 'easeInOut' }
        }
      >
        <div className="from-cyan to-accent mx-auto h-16 w-2.5 rounded-t-full bg-gradient-to-b shadow-[0_0_28px_rgba(179,102,240,0.5)]" />
        <div className="border-cyan/60 bg-deep absolute top-14 left-1/2 h-7 w-16 -translate-x-1/2 rounded-full border-4 shadow-[0_0_24px_rgba(179,102,240,0.34)]" />

        <article className="event-pass-surface border-cyan/45 relative overflow-hidden rounded-[2rem] border p-1 shadow-[0_40px_100px_rgba(122,58,208,0.48)]">
          <div className="from-deep via-brand to-accent relative flex min-h-[370px] flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-br p-6 text-white sm:min-h-[390px] sm:p-7">
            <div className="pass-scan via-cyan/20 pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent to-transparent" />
            <div className="border-cyan/20 absolute -top-20 -right-24 size-56 rounded-full border" />
            <div className="border-cyan/30 absolute -top-10 -right-12 size-36 rounded-full border" />

            <div className="relative flex items-start justify-between gap-6">
              <div>
                <p className="text-cyan text-xs font-semibold tracking-[0.16em] uppercase">
                  Future of Work
                </p>
                <p className="text-cyan/80 mt-1 text-sm">Bakı, 18 Sentyabr</p>
              </div>
              <WifiHigh size={23} weight="bold" className="text-cyan" />
            </div>

            <div className="relative mt-auto pt-16">
              <div className="flex items-end justify-between gap-5">
                <div>
                  <p className="text-cyan/75 text-xs font-medium">İştirakçı</p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                    Aylin Məmmədli
                  </h2>
                  <p className="text-cyan mt-2 text-sm">Məhsul rəhbəri</p>
                </div>
                <div className="text-deep shadow-deep/30 rounded-2xl bg-white p-2 shadow-lg">
                  <QrCode size={58} weight="fill" aria-label="Giriş QR kodu" />
                </div>
              </div>

              <div className="border-cyan/25 mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-5 text-xs">
                <span className="text-cyan flex items-center gap-2">
                  <CheckCircle size={17} weight="fill" />
                  Giriş aktivdir
                </span>
                <span className="flex items-center gap-2 text-white/75">
                  <MapPin size={17} weight="bold" />
                  Baku Convention Center
                </span>
              </div>
            </div>
          </div>
        </article>
      </motion.div>
    </div>
  )
}
