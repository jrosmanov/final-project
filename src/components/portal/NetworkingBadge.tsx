import {
  ArrowRight,
  CheckCircle,
  GithubLogo,
  IdentificationBadge,
  LinkedinLogo,
  MapPin,
  ShareNetwork,
  Sparkle,
} from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { QrCode } from '@/components/portal/QrCode'
import { usePortal } from '@/hooks/usePortal'
import { useAuth } from '@/hooks/useAuth'
import { useApiResource } from '@/hooks/useApiResource'
import { meApi } from '@/services/api'

export function NetworkingBadge() {
  const { role } = usePortal()
  const { account } = useAuth()
  const user = account?.type === 'user' ? account : null
  const { data: registrations } = useApiResource(
    (signal) => meApi.myEvents(signal),
    [],
    { enabled: Boolean(user) },
  )
  const currentRegistration =
    registrations?.find(
      ({ event, registration }) =>
        event.status === 'active' && registration.ticketActive,
    ) ?? registrations?.find(({ registration }) => registration.ticketActive)
  const reduceMotion = useReducedMotion()
  const badgeRole = role === 'participant' ? 'PARTICIPANT' : 'GUEST'
  const badgeRoleLabel = role === 'participant' ? 'İştirakçı' : 'Qonaq'

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
      <section>
        <div className="mb-5">
          <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
            <IdentificationBadge size={17} weight="fill" />
            Networking Badge
          </p>
          <h1 className="text-ink mt-1 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
            Rəqəmsal networking kartınız
          </h1>
          <p className="text-muted mt-2 max-w-[65ch] text-sm leading-6">
            Kartı həmkarınıza göstərin. QR kod profilinizi, maraqlarınızı və
            sosial keçidlərinizi birbaşa açır.
          </p>
        </div>

        <div className="pass-perspective mx-auto max-w-[680px] py-3 sm:py-8">
          <motion.article
            className="digital-pass border-cyan/55 relative isolate min-h-[420px] overflow-hidden rounded-3xl border p-5 text-white shadow-[0_34px_100px_rgba(122,58,208,0.35)] sm:min-h-[440px] sm:p-8"
            initial={reduceMotion ? false : { opacity: 0, y: 20, rotateX: 4 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.5 }}
          >
            <div className="relative z-[1] flex h-full min-h-[370px] flex-col justify-between">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-cyan flex items-center gap-2 text-xs font-semibold">
                    <Sparkle size={17} weight="fill" />
                    {currentRegistration?.event.title.toUpperCase() ??
                      'TƏMAS NETWORKING'}
                  </div>
                  <p className="mt-2 font-mono text-[10px] tracking-[0.14em] text-white/62">
                    {badgeRole} /{' '}
                    {currentRegistration?.registration.ticketCode ??
                      'Bilet yoxdur'}
                  </p>
                </div>
                <span className="border-cyan/45 bg-cyan/12 text-cyan inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold">
                  <CheckCircle size={14} weight="fill" />
                  {badgeRoleLabel}
                </span>
              </div>

              <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <div className="mb-5 grid size-16 place-items-center rounded-2xl border border-white/18 bg-white/12 text-xl font-bold backdrop-blur-lg">
                    {user?.initials}
                  </div>
                  <h2 className="text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">
                    {user?.name}
                  </h2>
                  <p className="text-cyan mt-2 text-base font-medium sm:text-lg">
                    {user?.role}
                  </p>
                  <p className="mt-3 flex items-center gap-2 text-xs text-white/68">
                    <MapPin size={16} weight="fill" />
                    {user?.location}
                  </p>
                </div>
                <QrCode
                  value={`${window.location.origin}/users/${encodeURIComponent(user?.username ?? '')}`}
                  label={`${user?.name ?? 'İstifadəçi'} sosial profil QR kodu`}
                  size={148}
                  className="shrink-0"
                />
              </div>
            </div>
          </motion.article>
        </div>
      </section>

      <aside className="space-y-4 xl:pt-28">
        <section className="border-line/35 bg-surface/76 rounded-3xl border p-5 shadow-[0_20px_55px_rgba(122,58,208,0.08)] backdrop-blur-xl sm:p-6">
          <span className="bg-accent/12 text-accent grid size-11 place-items-center rounded-2xl">
            <ShareNetwork size={24} weight="duotone" />
          </span>
          <h2 className="text-ink mt-5 text-xl font-semibold">
            Profil paylaşımı
          </h2>
          <p className="text-muted mt-2 text-sm leading-6">
            Bu QR kod yalnız ictimai profil məlumatlarınızı paylaşır. Əlaqə
            məlumatlarını profil ayarlarından idarə edə bilərsiniz.
          </p>

          <div className="mt-5 space-y-2">
            {user?.socials.linkedin ? (
              <a
                href={user.socials.linkedin}
                target="_blank"
                rel="noreferrer"
                className="border-line/35 text-muted hover:border-accent hover:text-ink flex min-h-12 items-center gap-3 rounded-xl border px-3.5 text-sm font-medium transition-colors"
              >
                <LinkedinLogo size={20} weight="fill" />
                LinkedIn profilini aç
                <ArrowRight className="ml-auto" size={17} />
              </a>
            ) : null}
            {user?.socials.github ? (
              <a
                href={user.socials.github}
                target="_blank"
                rel="noreferrer"
                className="border-line/35 text-muted hover:border-accent hover:text-ink flex min-h-12 items-center gap-3 rounded-xl border px-3.5 text-sm font-medium transition-colors"
              >
                <GithubLogo size={20} weight="fill" />
                GitHub profilini aç
                <ArrowRight className="ml-auto" size={17} />
              </a>
            ) : null}
          </div>
        </section>

        <p className="text-muted px-2 text-xs leading-5">
          Mobil cihazda kartı birbaşa göstərə və ya QR kodun ekran görüntüsünü
          saxlaya bilərsiniz.
        </p>
      </aside>
    </div>
  )
}
