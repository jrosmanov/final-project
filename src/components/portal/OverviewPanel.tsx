import {
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  MapPin,
  MicrophoneStage,
  ShieldCheck,
  UsersThree,
} from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { QrCode } from '@/components/portal/QrCode'
import { useBasePath } from '@/hooks/useBasePath'
import { usePortal } from '@/hooks/usePortal'
import { useAuth } from '@/hooks/useAuth'
import { useApiResource } from '@/hooks/useApiResource'
import { meApi } from '@/services/api'

export function OverviewPanel() {
  const { role } = usePortal()
  const { account } = useAuth()
  const user = account?.type === 'user' ? account : null
  const { data: registrations } = useApiResource(
    (signal) => meApi.myEvents(signal),
    [],
    { enabled: Boolean(user) },
  )
  const eligibleRegistrations = registrations?.filter(
    ({ registration }) => registration.ticketActive,
  )
  const activeRegistration =
    eligibleRegistrations?.find(({ event }) => event.status === 'active') ??
    eligibleRegistrations?.find(({ event }) => event.status === 'upcoming') ??
    eligibleRegistrations?.[0]
  const activeEvent = activeRegistration?.event
  const schedule = (activeEvent?.agenda ?? []).map((item) => {
    const speaker = activeEvent?.speakers.find(
      (entry) => entry.name === item.speaker,
    )
    return {
      ...item,
      role: speaker?.role ?? '',
      initials: speaker?.initials ?? '',
    }
  })
  const base = useBasePath()
  const reduceMotion = useReducedMotion()
  const isParticipant = role === 'participant'

  return (
    <div className="space-y-5 sm:space-y-6">
      <motion.section
        className="event-hero overflow-hidden rounded-3xl text-white shadow-[0_28px_80px_rgba(122,58,208,0.24)]"
        initial={reduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
      >
        <div className="relative grid gap-7 px-5 py-6 sm:px-8 sm:py-8 xl:grid-cols-[1fr_auto] xl:items-center xl:gap-10">
          <div className="relative z-[1] min-w-0">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span
                className={`border-cyan/50 bg-cyan/14 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold text-white ${isParticipant ? 'participant-status' : ''}`}
              >
                {isParticipant ? (
                  <CheckCircle size={15} weight="fill" />
                ) : (
                  <ShieldCheck size={15} weight="fill" />
                )}
                {isParticipant ? 'Təsdiqlənmiş İştirakçı' : 'Guest Pass'}
              </span>
              <span className="text-cyan rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium">
                Aktiv tədbir
              </span>
            </div>
            <p className="text-cyan text-xs font-semibold tracking-[0.12em] uppercase">
              {activeEvent?.organizer ?? 'TƏMAS'}
            </p>
            <h1 className="mt-2 max-w-[780px] text-[clamp(2rem,5vw,4.4rem)] leading-[1.02] font-semibold tracking-[-0.055em]">
              {activeEvent?.title ?? 'Tədbirlərinizə xoş gəlmisiniz'}
            </h1>
            <p className="mt-4 max-w-[60ch] text-sm leading-6 text-white/78 sm:text-base">
              {activeEvent?.shortDescription ??
                'Yeni tədbirləri kataloqdan seçərək şəxsi proqramınızı yaradın.'}
            </p>

            <div className="mt-6 grid gap-3 text-sm sm:flex sm:flex-wrap sm:gap-x-6">
              <span className="flex items-center gap-2 text-white/88">
                <CalendarBlank className="text-cyan" size={19} weight="fill" />
                {activeEvent?.dateLabel ?? 'Tarix seçilməyib'}
              </span>
              <span className="flex items-center gap-2 text-white/88">
                <MapPin className="text-cyan" size={19} weight="fill" />
                {activeEvent?.venue ?? 'Məkan seçilməyib'}
              </span>
            </div>
          </div>

          {activeRegistration ? (
            <div className="relative z-[1] flex items-center gap-4 rounded-2xl border border-white/18 bg-white/10 p-3.5 backdrop-blur-xl sm:w-fit sm:gap-5 sm:p-4 xl:flex-col xl:text-center">
              <QrCode
                value={`temas://check-in/${activeEvent?.id}/${activeRegistration.registration.qrToken}`}
                label={`${activeEvent?.title ?? 'Tədbir'} giriş QR kodu`}
                size={132}
                className="shrink-0"
              />
              <div className="min-w-0 xl:max-w-[150px]">
                <p className="font-semibold">Giriş QR kodu</p>
                <p className="mt-1 text-xs leading-5 text-white/68">
                  Məkan girişində skan edin. Kod bu hesab üçün unikaldır.
                </p>
                <p className="text-cyan mt-2 font-mono text-[10px] tracking-[0.12em]">
                  {activeRegistration.registration.ticketCode}
                </p>
              </div>
            </div>
          ) : (
            <div className="relative z-[1] max-w-60 rounded-2xl border border-white/18 bg-white/10 p-5 text-center backdrop-blur-xl">
              <ShieldCheck className="text-cyan mx-auto" size={32} />
              <p className="mt-3 font-semibold">Aktiv bilet yoxdur</p>
              <p className="mt-1 text-xs leading-5 text-white/68">
                İştirakçı bileti müraciət təsdiqlənəndən sonra görünəcək.
              </p>
            </div>
          )}
        </div>
      </motion.section>

      {!isParticipant ? (
        <motion.section
          className="upgrade-banner border-cyan/55 overflow-hidden rounded-3xl border"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center lg:p-7">
            <div className="flex items-start gap-4">
              <span className="bg-accent/12 text-brand portal-accent-text grid size-11 shrink-0 place-items-center rounded-2xl">
                <ShieldCheck size={24} weight="duotone" />
              </span>
              <div>
                <p className="text-brand portal-accent-text text-xs font-semibold">
                  Qonaq kabineti
                </p>
                <h2 className="text-ink mt-1 text-xl font-semibold tracking-[-0.025em] sm:text-2xl">
                  Rolunuz bu sessiya üçün sabitdir
                </h2>
                <p className="text-muted mt-1 max-w-[68ch] text-sm leading-6">
                  Tədbir kataloqunu araşdırın, biletlərinizi və giriş QR
                  kodlarını bir kabinetdən idarə edin.
                </p>
              </div>
            </div>
            <Link
              to={`${base}/events`}
              className="from-deep to-accent group flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(122,58,208,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
            >
              Tədbirlərə bax
              <ArrowRight size={18} weight="bold" />
            </Link>
          </div>
        </motion.section>
      ) : (
        <motion.section
          className="border-line/40 bg-surface/78 grid gap-5 rounded-3xl border p-5 shadow-[0_18px_50px_rgba(122,58,208,0.09)] backdrop-blur-xl sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="flex items-start gap-4">
            <span className="bg-accent/12 text-accent grid size-11 shrink-0 place-items-center rounded-2xl">
              <UsersThree size={24} weight="duotone" />
            </span>
            <div>
              <p className="text-brand portal-accent-text text-xs font-semibold">
                İştirakçı Bölməsi
              </p>
              <h2 className="text-ink mt-1 text-xl font-semibold sm:text-2xl">
                Networking alətləri aktivdir
              </h2>
              <p className="text-muted mt-1 max-w-[65ch] text-sm leading-6">
                Şəxsi badge-iniz, iştirakçılar kataloqu və görüş sorğuları
                istifadəyə hazırdır.
              </p>
            </div>
          </div>
          <Link
            to={`${base}/my-stand`}
            className="border-brand/25 text-brand portal-accent-text hover:bg-brand group flex min-h-12 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-[background-color,color,transform] hover:-translate-y-0.5 hover:text-white active:translate-y-0"
          >
            Stendimi aç
            <ArrowRight size={18} weight="bold" />
          </Link>
        </motion.section>
      )}

      <section className="border-line/35 bg-surface/72 rounded-3xl border p-5 shadow-[0_20px_55px_rgba(122,58,208,0.08)] backdrop-blur-xl sm:p-7">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
              <MicrophoneStage size={17} weight="fill" />
              Tədbir proqramı
            </p>
            <h2 className="text-ink mt-1 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
              Cədvəl və spikerlər
            </h2>
          </div>
          <span className="text-muted flex items-center gap-2 text-xs font-medium">
            <Clock size={16} />
            {activeEvent?.dateLabel ?? 'Aktiv tədbir yoxdur'}
          </span>
        </div>

        <div className="mt-6 grid gap-3 xl:grid-cols-2">
          {schedule.map((item, index) => (
            <article
              key={item.time}
              className="schedule-item border-line/30 bg-canvas/55 hover:border-accent/60 grid grid-cols-[auto_1fr] gap-4 rounded-2xl border p-4 transition-[border-color,transform] hover:-translate-y-0.5 sm:grid-cols-[64px_1fr_auto] sm:items-center"
            >
              <time className="text-brand portal-accent-text font-mono text-sm font-bold">
                {item.time}
              </time>
              <div className="min-w-0">
                <h3 className="text-ink text-sm font-semibold sm:text-base">
                  {item.title}
                </h3>
                <p className="text-muted mt-1 text-xs leading-5">
                  {item.speaker} <span aria-hidden="true">/</span> {item.role}
                </p>
              </div>
              <span
                className={`from-brand to-accent col-start-2 row-start-2 grid size-10 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold text-white sm:col-start-3 sm:row-start-auto ${index % 2 ? 'rotate-2' : '-rotate-2'}`}
                aria-hidden="true"
              >
                {item.initials}
              </span>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
