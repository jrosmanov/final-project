'use client'

import {
  ArrowRight,
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  InstagramLogo,
  LinkedinLogo,
  Phone,
  WarningCircle,
  XLogo,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type FormEvent } from 'react'
import { Reveal } from '@/components/landing/Reveal'
import { submitContactRequest } from '@/services/contactService'

interface FormErrors {
  name?: string
  email?: string
  event?: string
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const socialLinks = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com', icon: LinkedinLogo },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com',
    icon: InstagramLogo,
  },
  { label: 'X', href: 'https://x.com', icon: XLogo },
] as const

function getTextValue(data: FormData, key: string) {
  const value = data.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export function Contact() {
  const nameId = useId()
  const emailId = useId()
  const eventId = useId()
  const [errors, setErrors] = useState<FormErrors>({})
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'success' | 'error'
  >('idle')

  function clearError(field: keyof FormErrors) {
    setStatus('idle')
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const name = getTextValue(data, 'name')
    const email = getTextValue(data, 'email')
    const eventName = getTextValue(data, 'event')
    const nextErrors: FormErrors = {}

    if (name.length < 2) nextErrors.name = 'Adınızı tam daxil edin.'
    if (!emailPattern.test(email))
      nextErrors.email = 'Düzgün e-poçt ünvanı daxil edin.'
    if (eventName.length < 3)
      nextErrors.event = 'Tədbiriniz haqqında qısa məlumat yazın.'

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setStatus('idle')
      return
    }

    setErrors({})
    setStatus('submitting')

    void submitContactRequest({ name, email, event: eventName })
      .then(() => {
        setStatus('success')
        form.reset()
      })
      .catch(() => {
        setStatus('error')
      })
  }

  const inputClass = (hasError: boolean) =>
    `mt-2 w-full rounded-2xl border bg-deep/35 px-4 py-3.5 text-sm text-white outline-none transition-all placeholder:text-cyan/75 focus:bg-deep/50 ${
      hasError
        ? 'border-cyan focus:border-cyan focus:ring-4 focus:ring-cyan/15'
        : 'border-accent/35 focus:border-cyan focus:ring-4 focus:ring-cyan/10'
    }`

  return (
    <section id="elaqe" className="bg-canvas relative py-24 sm:py-32">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10">
        <div className="contact-shell from-deep via-logo to-brand shadow-glow relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br p-5 text-white sm:p-8 lg:p-12">
          <div className="bg-cyan/20 pointer-events-none absolute -top-32 right-[12%] size-80 rounded-full blur-3xl" />
          <div className="bg-accent/25 pointer-events-none absolute -bottom-32 left-[8%] size-72 rounded-full blur-3xl" />

          <div className="relative grid gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:items-center lg:gap-16">
            <Reveal>
              <p className="text-cyan text-sm font-semibold tracking-[0.16em] uppercase">
                Əlaqə
              </p>
              <h2 className="font-display mt-4 max-w-[12ch] text-4xl leading-tight font-semibold tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
                Növbəti tədbirinizi birlikdə quraq.
              </h2>
              <p className="text-cyan/75 mt-6 max-w-[52ch] text-base leading-8">
                Komandanız, iştirakçı sayı və məqsədiniz barədə danışın. Sizə
                uyğun axını birlikdə seçək.
              </p>

              <div className="mt-9 space-y-4">
                <a
                  href="mailto:salam@temas.events"
                  className="group hover:text-cyan flex items-center gap-4 text-sm text-white/85 transition-colors"
                >
                  <span className="border-cyan/20 bg-cyan/10 text-cyan grid size-11 place-items-center rounded-2xl border">
                    <EnvelopeSimple size={22} weight="duotone" />
                  </span>
                  salam@temas.events
                </a>
                <a
                  href="tel:+994123102026"
                  className="group hover:text-cyan flex items-center gap-4 text-sm text-white/85 transition-colors"
                >
                  <span className="border-cyan/20 bg-cyan/10 text-cyan grid size-11 place-items-center rounded-2xl border">
                    <Phone size={22} weight="duotone" />
                  </span>
                  +994 12 310 20 26
                </a>
              </div>

              <div className="mt-8 flex items-center gap-3">
                {socialLinks.map((social) => {
                  const Icon = social.icon
                  return (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.label}
                      className="border-cyan/25 bg-deep/25 text-cyan hover:border-cyan hover:bg-cyan hover:text-deep grid size-11 place-items-center rounded-full border transition-all hover:-translate-y-1"
                    >
                      <Icon size={20} weight="bold" />
                    </a>
                  )
                })}
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <form
                className="rounded-[1.75rem] border border-white/25 bg-white/10 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_30px_80px_rgba(122,58,208,0.35)] backdrop-blur-2xl sm:p-8"
                onSubmit={handleSubmit}
                noValidate
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={nameId}
                      className="text-sm font-medium text-white"
                    >
                      Ad və soyad
                    </label>
                    <input
                      id={nameId}
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Aylin Məmmədli"
                      className={inputClass(Boolean(errors.name))}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={
                        errors.name ? `${nameId}-error` : undefined
                      }
                      onChange={() => clearError('name')}
                    />
                    {errors.name ? (
                      <p
                        id={`${nameId}-error`}
                        className="text-cyan mt-2 flex items-center gap-1.5 text-xs"
                      >
                        <WarningCircle size={14} weight="fill" />
                        {errors.name}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor={emailId}
                      className="text-sm font-medium text-white"
                    >
                      E-poçt
                    </label>
                    <input
                      id={emailId}
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="aylin@sirket.az"
                      className={inputClass(Boolean(errors.email))}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={
                        errors.email ? `${emailId}-error` : undefined
                      }
                      onChange={() => clearError('email')}
                    />
                    {errors.email ? (
                      <p
                        id={`${emailId}-error`}
                        className="text-cyan mt-2 flex items-center gap-1.5 text-xs"
                      >
                        <WarningCircle size={14} weight="fill" />
                        {errors.email}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor={eventId}
                    className="text-sm font-medium text-white"
                  >
                    Tədbir haqqında
                  </label>
                  <textarea
                    id={eventId}
                    name="event"
                    rows={5}
                    placeholder="Format, tarix və təxmini iştirakçı sayını qeyd edin"
                    className={`${inputClass(Boolean(errors.event))} resize-none`}
                    aria-invalid={Boolean(errors.event)}
                    aria-describedby={
                      errors.event ? `${eventId}-error` : undefined
                    }
                    onChange={() => clearError('event')}
                  />
                  {errors.event ? (
                    <p
                      id={`${eventId}-error`}
                      className="text-cyan mt-2 flex items-center gap-1.5 text-xs"
                    >
                      <WarningCircle size={14} weight="fill" />
                      {errors.event}
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="group bg-logo shadow-deep/20 hover:text-logo mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 font-semibold text-white shadow-lg transition-all hover:-translate-y-1 hover:bg-white active:translate-y-px disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0"
                >
                  {status === 'submitting' ? (
                    <>
                      <CircleNotch
                        size={18}
                        weight="bold"
                        className="motion-safe:animate-spin"
                      />
                      Göndərilir
                    </>
                  ) : (
                    <>
                      Müraciəti göndər
                      <ArrowRight
                        size={18}
                        weight="bold"
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </>
                  )}
                </button>

                <AnimatePresence mode="wait">
                  {status === 'success' ? (
                    <motion.p
                      key="success"
                      role="status"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="border-cyan/25 bg-cyan/10 text-cyan mt-4 flex items-start gap-2 rounded-2xl border p-3 text-sm"
                    >
                      <CheckCircle
                        size={19}
                        weight="fill"
                        className="mt-0.5 shrink-0"
                      />
                      Müraciətiniz qəbul edildi. Komandamız tezliklə sizinlə
                      əlaqə saxlayacaq.
                    </motion.p>
                  ) : status === 'error' ? (
                    <motion.p
                      key="error"
                      role="alert"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="border-cyan/25 bg-deep/25 text-cyan mt-4 flex items-start gap-2 rounded-2xl border p-3 text-sm"
                    >
                      <WarningCircle
                        size={19}
                        weight="fill"
                        className="mt-0.5 shrink-0"
                      />
                      Müraciət göndərilmədi. Bir qədər sonra yenidən cəhd edin.
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </form>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
