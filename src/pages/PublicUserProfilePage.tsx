import {
  ArrowLeft,
  Briefcase,
  CalendarCheck,
  FacebookLogo,
  GithubLogo,
  IdentificationBadge,
  InstagramLogo,
  LinkedinLogo,
  MapPin,
  Storefront,
} from '@phosphor-icons/react'
import { Link, useParams } from 'react-router-dom'
import { BrandLogo } from '@/components/common/BrandLogo'
import { QrCode } from '@/components/portal/QrCode'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import type { PublicUserProfile } from '@/data/publicUsers'
import { useApiResource } from '@/hooks/useApiResource'
import { useBasePath } from '@/hooks/useBasePath'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { publicApi } from '@/services/api'

const roleStyles: Record<string, string> = {
  Developer: 'border-accent/35 bg-accent/10 text-brand dark:text-cyan',
  PM: 'border-cyan/45 bg-cyan/14 text-deep dark:text-cyan',
  Designer: 'border-brand/25 bg-brand/8 text-brand dark:text-cyan',
}

const fallbackRoleStyle = 'border-brand/25 bg-brand/8 text-brand dark:text-cyan'

export function PublicUserProfilePage() {
  const { id } = useParams()
  const base = useBasePath()
  const {
    data: profile,
    loading,
    error,
  } = useApiResource<PublicUserProfile>(
    (signal) => publicApi.user(id!, signal),
    [id],
    { enabled: Boolean(id) },
  )
  useDocumentTitle(
    profile ? `${profile.name} | İştirakçı profili` : 'İştirakçı profili',
  )

  if (loading) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-[#f5f8ff] dark:bg-[#020a32]">
        <p className="animate-pulse text-sm font-semibold text-[#041780] dark:text-white">
          Profil yüklənir...
        </p>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-[#f5f8ff] px-6 text-center dark:bg-[#020a32]">
        <div>
          <h1 className="text-xl font-semibold text-[#041780] dark:text-white">
            {error ?? 'İstifadəçi tapılmadı.'}
          </h1>
        </div>
      </div>
    )
  }

  const socialLinks = [
    { label: 'LinkedIn', href: profile.socials.linkedin, icon: LinkedinLogo },
    { label: 'GitHub', href: profile.socials.github, icon: GithubLogo },
    {
      label: 'Instagram',
      href: profile.socials.instagram,
      icon: InstagramLogo,
    },
    { label: 'Facebook', href: profile.socials.facebook, icon: FacebookLogo },
  ]

  return (
    <main className="public-profile-page bg-canvas text-ink min-h-[100dvh] overflow-x-hidden">
      <header className="border-line/25 bg-canvas/88 sticky top-0 z-20 border-b backdrop-blur-2xl">
        <div className="mx-auto flex min-h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="Ana səhifə">
            <BrandLogo className="w-[148px]" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to={base}
              className="border-line/35 bg-surface text-muted hover:border-accent hover:text-ink flex min-h-10 items-center gap-2 rounded-xl border px-3 text-[10px] font-bold transition-colors"
            >
              <ArrowLeft size={15} weight="bold" />
              <span className="hidden sm:inline">Kabinetə qayıt</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
        <section className="public-profile-hero relative overflow-hidden rounded-3xl bg-[#041780] p-5 text-white shadow-[0_28px_85px_rgba(4,23,128,0.25)] sm:p-8">
          <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="border-cyan/30 from-brand to-accent grid size-24 shrink-0 place-items-center rounded-3xl border-4 bg-gradient-to-br text-2xl font-bold shadow-[0_18px_50px_rgba(5,159,210,0.3)] sm:size-32 sm:text-3xl">
              {profile.initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-3 py-1 text-[9px] font-bold ${roleStyles[profile.role] ?? fallbackRoleStyle}`}
                >
                  {profile.role}
                </span>
                <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[9px] font-semibold text-white/65">
                  {profile.age} yaş
                </span>
              </div>
              <h1 className="mt-4 text-3xl font-bold tracking-[-0.055em] sm:text-5xl">
                {profile.name}
              </h1>
              <p className="text-cyan mt-1 text-sm font-semibold">
                {profile.username}
              </p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[10px] text-white/58">
                <span className="flex items-center gap-1.5">
                  <Briefcase className="text-cyan" size={15} weight="fill" />
                  {profile.company}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="text-cyan" size={15} weight="fill" />
                  {profile.location}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:max-w-[210px] sm:justify-end">
              {socialLinks.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:bg-cyan hover:text-deep grid size-11 place-items-center rounded-xl border border-white/15 bg-white/8 text-white transition-[background-color,color,transform] hover:-translate-y-0.5"
                  aria-label={`${profile.name} — ${label}`}
                >
                  <Icon size={20} weight="fill" />
                </a>
              ))}
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
          <div className="space-y-5">
            <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)] sm:p-7">
              <p className="text-accent text-[9px] font-bold tracking-[0.14em] uppercase">
                Haqqında
              </p>
              <h2 className="text-ink mt-2 text-xl font-bold tracking-[-0.03em]">
                Bio və peşəkar maraqlar
              </h2>
              <p className="text-muted mt-4 text-sm leading-7">{profile.bio}</p>
            </article>

            <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)] sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-accent text-[9px] font-bold tracking-[0.14em] uppercase">
                    Tədbir tarixçəsi
                  </p>
                  <h2 className="text-ink mt-2 text-xl font-bold tracking-[-0.03em]">
                    İştirak etdiyi tədbirlər
                  </h2>
                </div>
                <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
                  <CalendarCheck size={20} weight="duotone" />
                </span>
              </div>
              <div className="mt-5 space-y-3">
                {profile.events.map((event) => (
                  <article
                    key={event.id}
                    className="border-line/25 bg-canvas/50 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center"
                  >
                    <span className="bg-deep text-cyan grid size-11 shrink-0 place-items-center rounded-xl">
                      <CalendarCheck size={20} weight="duotone" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-ink block text-xs font-bold">
                        {event.title}
                      </span>
                      <span className="text-muted mt-1 block text-[9px]">
                        {event.date} · {event.venue}
                      </span>
                    </span>
                    <span className="border-cyan/35 bg-cyan/10 text-brand dark:text-cyan w-fit rounded-full border px-2.5 py-1 text-[8px] font-bold">
                      {event.status}
                    </span>
                  </article>
                ))}
              </div>
            </article>
          </div>

          <div className="space-y-5">
            <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)]">
              <div className="flex items-center gap-3">
                <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
                  <IdentificationBadge size={21} weight="duotone" />
                </span>
                <div>
                  <p className="text-ink text-sm font-bold">Networking Badge</p>
                  <p className="text-muted mt-1 text-[9px]">
                    İctimai profil önbaxışı
                  </p>
                </div>
              </div>
              <div className="from-deep to-brand mt-5 overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white">
                <QrCode
                  value={`temas://users/${profile.id}`}
                  label={`${profile.name} profil QR kodu`}
                  size={132}
                  className="mx-auto"
                />
                <p className="mt-4 text-center text-sm font-bold">
                  {profile.name}
                </p>
                <p className="text-cyan mt-1 text-center text-[9px]">
                  {profile.role} · {profile.company}
                </p>
              </div>
            </article>

            {profile.activeStand ? (
              <article className="border-cyan/35 bg-cyan/8 rounded-3xl border p-5">
                <div className="flex items-center gap-3">
                  <span className="bg-deep text-cyan grid size-10 place-items-center rounded-xl">
                    <Storefront size={20} weight="duotone" />
                  </span>
                  <div>
                    <p className="text-accent text-[8px] font-bold tracking-[0.12em] uppercase">
                      Aktiv stend
                    </p>
                    <h2 className="text-ink mt-1 text-sm font-bold">
                      {profile.activeStand.company}
                    </h2>
                  </div>
                </div>
                <div className="border-cyan/25 mt-4 grid grid-cols-2 gap-3 border-t pt-4 text-[9px]">
                  <div>
                    <p className="text-muted">Stend</p>
                    <p className="text-ink mt-1 font-bold">
                      #{profile.activeStand.standId}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Yer</p>
                    <p className="text-ink mt-1 font-bold">
                      {profile.activeStand.hall}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-muted">Fokus</p>
                    <p className="text-ink mt-1 font-bold">
                      {profile.activeStand.focus}
                    </p>
                  </div>
                </div>
              </article>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  )
}
