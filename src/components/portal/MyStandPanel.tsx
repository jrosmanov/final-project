import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowSquareOut,
  Buildings,
  CheckCircle,
  EnvelopeSimple,
  FloppyDisk,
  Globe,
  LinkedinLogo,
  MapPin,
  NotePencil,
  Package,
  Phone,
  Storefront,
  X,
} from '@phosphor-icons/react'
import { useState, useTransition, type FormEvent, type ReactNode } from 'react'
import type {
  PersonalStandCategory,
  PersonalStandProfile,
} from '@/context/PortalContext'
import { usePortal } from '@/hooks/usePortal'

const standCategories: PersonalStandCategory[] = [
  'Texnologiya',
  'Kənd Təsərrüfatı',
  'Reklam',
  'Maliyyə & B2B',
]

interface StandFormState extends Omit<PersonalStandProfile, 'products'> {
  products: string
}

function createFormState(stand: PersonalStandProfile): StandFormState {
  return {
    ...stand,
    contacts: { ...stand.contacts },
    products: stand.products.join(', '),
  }
}

function getInitials(companyName: string) {
  return companyName
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toLocaleUpperCase('az')
}

export function MyStandPanel() {
  const { personalStand, updatePersonalStand } = usePortal()
  const [editorOpen, setEditorOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [draft, setDraft] = useState<StandFormState>(() =>
    createFormState(personalStand),
  )
  const [isSaving, startTransition] = useTransition()

  function handleEditorChange(open: boolean) {
    if (open) {
      setDraft(createFormState(personalStand))
      setSaved(false)
    }
    setEditorOpen(open)
  }

  function updateContact(
    field: keyof PersonalStandProfile['contacts'],
    value: string,
  ) {
    setDraft((current) => ({
      ...current,
      contacts: { ...current.contacts, [field]: value },
    }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const products = draft.products
      .split(/[\n,]+/)
      .map((product) => product.trim())
      .filter(Boolean)

    startTransition(() => {
      updatePersonalStand({ ...draft, products })
      setSaved(true)
      setEditorOpen(false)
    })
  }

  return (
    <section>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
            <Storefront size={18} weight="fill" />
            Şirkət təqdimatı
          </p>
          <h1 className="text-ink mt-2 text-3xl font-bold tracking-[-0.045em] sm:text-4xl lg:text-5xl">
            Stendim
          </h1>
          <p className="text-muted mt-3 max-w-[68ch] text-sm leading-6">
            Tədbir ziyarətçilərinin gördüyü stend məlumatlarını, məhsulları və
            əlaqə kanallarını buradan idarə edin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleEditorChange(true)}
          className="from-deep to-accent flex min-h-12 w-fit items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-bold text-white shadow-[0_16px_36px_rgba(122,58,208,0.24)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
        >
          <NotePencil size={19} weight="fill" />
          Stendi redaktə et
        </button>
      </div>

      {saved ? (
        <div
          className="border-cyan/55 bg-cyan/15 text-deep portal-success-text mt-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold"
          role="status"
        >
          <CheckCircle size={19} weight="fill" />
          Stend məlumatları yeniləndi
        </div>
      ) : null}

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.18fr)_minmax(300px,0.82fr)]">
        <article className="relative isolate overflow-hidden rounded-3xl border border-[#059FD2]/55 bg-[linear-gradient(135deg,#041780_0%,#041780_68%,#059FD2_125%)] p-6 text-white shadow-[0_30px_90px_rgba(122,58,208,0.3)] sm:p-8">
          <div className="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full border border-white/12 shadow-[0_0_0_42px_rgba(179,102,240,0.05),0_0_0_84px_rgba(179,102,240,0.035)]" />
          <div className="relative z-[1] flex min-h-[360px] flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-14 place-items-center rounded-2xl border border-white/20 bg-white/12 text-base font-bold backdrop-blur-lg">
                  {getInitials(personalStand.companyName)}
                </span>
                <span>
                  <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#059FD2] uppercase">
                    Şirkət stendi
                  </span>
                  <span className="mt-1 block text-xs text-white/64">
                    Profil ziyarətçilər üçün aktivdir
                  </span>
                </span>
              </div>
              <span className="rounded-xl bg-[#059FD2] px-4 py-2 text-sm font-extrabold text-[#041780] shadow-[0_0_30px_rgba(179,102,240,0.42)]">
                #{personalStand.standNumber}
              </span>
            </div>

            <div className="my-auto py-10">
              <p className="mb-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-white/62">
                <span>{personalStand.eventName}</span>
                <span>•</span>
                <span>{personalStand.hall}</span>
              </p>
              <span className="inline-flex rounded-full border border-[#059FD2]/45 bg-[#059FD2]/12 px-3 py-1.5 text-[11px] font-semibold text-[#059FD2]">
                {personalStand.category}
              </span>
              <h2 className="mt-4 max-w-2xl text-3xl font-bold tracking-[-0.05em] sm:text-5xl">
                {personalStand.companyName}
              </h2>
              <p className="mt-4 max-w-[62ch] text-sm leading-6 text-white/72">
                {personalStand.bio}
              </p>
            </div>

            <div className="border-t border-white/16 pt-5">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-white/52 uppercase">
                Təqdim olunan məhsullar
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {personalStand.products.map((product) => (
                  <span
                    key={product}
                    className="rounded-lg border border-white/16 bg-white/10 px-3 py-2 text-xs font-semibold"
                  >
                    {product}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>

        <aside className="border-line/35 bg-surface/78 rounded-3xl border p-5 shadow-[0_20px_55px_rgba(122,58,208,0.08)] backdrop-blur-xl sm:p-6">
          <div className="flex items-center gap-3">
            <span className="bg-accent/12 text-brand portal-accent-text grid size-11 place-items-center rounded-2xl">
              <Buildings size={23} weight="duotone" />
            </span>
            <div>
              <h2 className="text-ink text-lg font-bold">Əlaqə məlumatları</h2>
              <p className="text-muted mt-0.5 text-xs">
                Stend profilində görünür
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <div className="border-cyan/35 bg-cyan/8 mb-4 rounded-2xl border p-4">
              <p className="text-accent flex items-center gap-2 text-[10px] font-bold">
                <MapPin size={16} weight="fill" /> {personalStand.hall}
              </p>
              <p className="text-muted mt-2 text-[10px] leading-5">
                {personalStand.location}
              </p>
            </div>
            <ContactRow
              icon={Globe}
              label="Vebsayt"
              value={personalStand.contacts.website}
              href={personalStand.contacts.website}
              external
            />
            <ContactRow
              icon={LinkedinLogo}
              label="LinkedIn"
              value="Peşəkar profil"
              href={personalStand.contacts.linkedin}
              external
            />
            <ContactRow
              icon={EnvelopeSimple}
              label="E-poçt"
              value={personalStand.contacts.email}
              href={`mailto:${personalStand.contacts.email}`}
            />
            <ContactRow
              icon={Phone}
              label="Telefon"
              value={personalStand.contacts.phone}
              href={`tel:${personalStand.contacts.phone.replace(/\s/g, '')}`}
            />
          </div>

          <div className="border-line/30 bg-canvas/55 mt-6 rounded-2xl border p-4">
            <div className="flex items-start gap-3">
              <Package
                className="text-accent mt-0.5 shrink-0"
                size={20}
                weight="duotone"
              />
              <p className="text-muted text-xs leading-5">
                Dəqiq və aktual məlumatlar görüş sorğularında şirkətinizi daha
                aydın təqdim edir.
              </p>
            </div>
          </div>
        </aside>
      </div>

      <Dialog.Root open={editorOpen} onOpenChange={handleEditorChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="stand-dialog-overlay fixed inset-0 z-40 bg-[#041780]/68 backdrop-blur-sm" />
          <Dialog.Content className="stand-dialog-content border-line/45 bg-surface fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border p-5 shadow-[0_30px_100px_rgba(122,58,208,0.38)] sm:p-7">
            <div className="pr-10">
              <Dialog.Title className="text-ink text-2xl font-bold tracking-[-0.035em]">
                Stend məlumatlarını yenilə
              </Dialog.Title>
              <Dialog.Description className="text-muted mt-2 text-sm leading-6">
                Dəyişikliklər stend kartında və ziyarətçilərə açıq profildə
                dərhal görünəcək.
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="border-line/45 text-muted hover:border-accent hover:text-ink absolute top-5 right-5 grid size-10 place-items-center rounded-xl border transition-colors"
              aria-label="Redaktə pəncərəsini bağla"
            >
              <X size={18} weight="bold" />
            </Dialog.Close>

            <form onSubmit={handleSubmit} className="mt-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <StandField label="Stend nömrəsi (admin təyinatı)">
                  <input
                    required
                    disabled
                    value={draft.standNumber}
                    className="portal-input"
                    placeholder="A-084"
                  />
                </StandField>
                <StandField label="Şirkət adı">
                  <input
                    required
                    value={draft.companyName}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        companyName: event.target.value,
                      }))
                    }
                    className="portal-input"
                  />
                </StandField>
                <StandField label="Kateqoriya">
                  <select
                    value={draft.category}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        category: event.target.value as PersonalStandCategory,
                      }))
                    }
                    className="portal-input cursor-pointer"
                  >
                    {standCategories.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </StandField>
                <StandField label="Məhsullar">
                  <input
                    required
                    value={draft.products}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        products: event.target.value,
                      }))
                    }
                    className="portal-input"
                    placeholder="Məhsulları vergüllə ayırın"
                  />
                </StandField>
                <StandField label="Bio" className="sm:col-span-2">
                  <textarea
                    required
                    rows={4}
                    value={draft.bio}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        bio: event.target.value,
                      }))
                    }
                    className="portal-input resize-none"
                  />
                </StandField>
              </div>

              <div className="border-line/30 mt-6 border-t pt-6">
                <h3 className="text-ink text-sm font-bold">Əlaqə keçidləri</h3>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <StandField label="Vebsayt">
                    <input
                      type="url"
                      required
                      value={draft.contacts.website}
                      onChange={(event) =>
                        updateContact('website', event.target.value)
                      }
                      className="portal-input"
                    />
                  </StandField>
                  <StandField label="LinkedIn">
                    <input
                      type="url"
                      required
                      value={draft.contacts.linkedin}
                      onChange={(event) =>
                        updateContact('linkedin', event.target.value)
                      }
                      className="portal-input"
                    />
                  </StandField>
                  <StandField label="E-poçt">
                    <input
                      type="email"
                      required
                      value={draft.contacts.email}
                      onChange={(event) =>
                        updateContact('email', event.target.value)
                      }
                      className="portal-input"
                    />
                  </StandField>
                  <StandField label="Telefon">
                    <input
                      type="tel"
                      required
                      value={draft.contacts.phone}
                      onChange={(event) =>
                        updateContact('phone', event.target.value)
                      }
                      className="portal-input"
                    />
                  </StandField>
                </div>
              </div>

              <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Dialog.Close className="border-line/50 text-muted hover:border-accent hover:text-ink min-h-12 rounded-xl border px-5 text-sm font-semibold transition-colors">
                  Ləğv et
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="from-deep to-accent flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-sm font-bold text-white disabled:opacity-60"
                >
                  <FloppyDisk size={19} weight="fill" />
                  {isSaving ? 'Saxlanılır...' : 'Dəyişiklikləri saxla'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  )
}

type ContactIcon = typeof Globe

function ContactRow({
  icon: Icon,
  label,
  value,
  href,
  external = false,
}: {
  icon: ContactIcon
  label: string
  value: string
  href: string
  external?: boolean
}) {
  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      className="border-line/35 bg-canvas/48 hover:border-accent flex min-h-14 items-center gap-3 rounded-xl border px-3.5 transition-colors"
    >
      <Icon className="text-accent shrink-0" size={19} weight="duotone" />
      <span className="min-w-0 flex-1">
        <span className="text-muted block text-[10px] font-semibold">
          {label}
        </span>
        <span className="text-ink block truncate text-xs font-bold">
          {value}
        </span>
      </span>
      <ArrowSquareOut className="text-muted shrink-0" size={16} />
    </a>
  )
}

function StandField({
  label,
  className = '',
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <label className={className}>
      <span className="text-ink mb-2 block text-xs font-semibold">{label}</span>
      {children}
    </label>
  )
}
