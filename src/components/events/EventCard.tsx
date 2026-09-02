import {
  ArrowRight,
  CalendarBlank,
  Clock,
  MapPin,
  Ticket,
  UserCircle,
} from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import type { EventRecord } from '@/data/events'

const statusLabels = {
  active: 'Davam edir',
  upcoming: 'Qarşıdan gəlir',
  past: 'Başa çatıb',
} as const

interface EventCardProps {
  event: EventRecord
  featured?: boolean
}

export function EventCard({ event, featured = false }: EventCardProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.article
      layout
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.985 }}
      transition={{ duration: reduceMotion ? 0 : 0.25 }}
      className={`event-catalog-card border-line/35 bg-surface/78 group overflow-hidden rounded-3xl border shadow-[0_20px_56px_rgba(122,58,208,0.08)] backdrop-blur-xl ${featured ? 'md:col-span-2 xl:grid xl:grid-cols-[1.12fr_0.88fr]' : ''}`}
    >
      <Link
        to={`/dashboard/events/${event.id}`}
        className={`purple-media relative block overflow-hidden ${featured ? 'min-h-[270px] xl:min-h-full' : 'aspect-[16/9]'}`}
        aria-label={`${event.title} tədbirinə bax`}
      >
        <img
          src={event.banner}
          alt={event.bannerAlt}
          loading={featured ? 'eager' : 'lazy'}
          className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
        />
        <span className="from-deep/50 absolute inset-0 bg-gradient-to-t via-transparent to-transparent" />
        <span className="absolute right-4 bottom-4 left-4 flex items-center justify-between gap-3 text-white">
          <span className="border-cyan/45 bg-deep/55 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-lg">
            {statusLabels[event.status]}
          </span>
          <span className="border-cyan bg-cyan text-deep inline-flex min-h-9 items-center rounded-xl border px-4 py-2 text-sm font-extrabold tracking-[-0.02em] shadow-[0_0_0_3px_rgba(179,102,240,0.18),0_12px_30px_rgba(122,58,208,0.28)]">
            {event.pricing === 'free' ? 'Ödənişsiz' : `₼${event.price}`}
          </span>
        </span>
      </Link>

      <div className={`flex flex-col p-5 sm:p-6 ${featured ? 'xl:p-8' : ''}`}>
        <p className="text-brand portal-accent-text text-xs font-semibold">
          {event.category}
        </p>
        <Link to={`/dashboard/events/${event.id}`} className="mt-2 block">
          <h2
            className={`text-ink group-hover:text-accent tracking-[-0.04em] transition-colors ${featured ? 'text-3xl leading-[1.08] font-extrabold sm:text-4xl' : 'text-xl font-bold'}`}
          >
            {event.title}
          </h2>
        </Link>
        <p className="text-muted mt-2 text-sm leading-6">
          {event.shortDescription}
        </p>

        <div
          className={`mt-5 grid gap-2.5 text-xs ${featured ? 'sm:grid-cols-2' : ''}`}
        >
          <span className="text-muted flex items-center gap-2">
            <CalendarBlank className="text-accent" size={17} weight="fill" />
            {event.dateLabel}
          </span>
          <span className="text-muted flex items-center gap-2">
            <Clock className="text-accent" size={17} weight="fill" />
            {event.timeLabel}
          </span>
          <span className="text-muted flex items-center gap-2">
            <MapPin className="text-accent" size={17} weight="fill" />
            {event.venue}
          </span>
          <span className="text-muted flex items-center gap-2">
            <UserCircle className="text-accent" size={17} weight="fill" />
            {event.organizer}
          </span>
        </div>

        <div className="border-line/30 mt-auto flex items-center justify-between gap-4 border-t pt-5">
          <span className="text-ink flex items-center gap-2 text-xs font-semibold">
            <Ticket className="text-accent" size={18} weight="duotone" />
            {event.pricing === 'free'
              ? 'Pulsuz giriş'
              : `Bilet ₼${event.price}`}
          </span>
          <Link
            to={`/dashboard/events/${event.id}`}
            className="text-brand portal-accent-text group/link inline-flex items-center gap-1.5 text-xs font-semibold"
          >
            Ətraflı və Qeydiyyat
            <ArrowRight
              size={17}
              weight="bold"
              className="transition-transform group-hover/link:translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </motion.article>
  )
}
