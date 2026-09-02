import {
  Buildings,
  CheckCircle,
  EnvelopeSimple,
  Globe,
  ImageSquare,
  MapPin,
  Phone,
  ShieldCheck,
  UploadSimple,
} from '@phosphor-icons/react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function CompanySettings() {
  const { profile, updateProfile, session } = useCompanyPortal()
  const [draft, setDraft] = useState(profile)
  const [saved, setSaved] = useState(false)
  useDocumentTitle('Şirkət profili | Şirkət paneli')

  function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        setDraft((current) => ({
          ...current,
          logoDataUrl: reader.result as string,
        }))
        setSaved(false)
      }
    })
    reader.readAsDataURL(file)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void updateProfile(draft)
    setSaved(true)
  }

  return (
    <section>
      <div>
        <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
          Təşkilat hesabı
        </p>
        <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
          Korporativ profil
        </h2>
        <p className="text-muted mt-2 max-w-[66ch] text-sm leading-6">
          Təşkilat məlumatlarını və tədbir səhifələrində görünən brend profilini
          yeniləyin.
        </p>
      </div>

      {saved ? (
        <div
          className="border-cyan/40 bg-cyan/10 text-brand dark:text-cyan mt-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold"
          role="status"
        >
          <CheckCircle size={18} weight="fill" />
          Şirkət profili yeniləndi.
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.6fr)]"
      >
        <div className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)] sm:p-7">
          <div className="border-line/25 flex items-center gap-3 border-b pb-5">
            <span className="bg-deep text-cyan grid size-11 place-items-center rounded-xl">
              <Buildings size={22} weight="duotone" />
            </span>
            <div>
              <h3 className="text-ink text-base font-bold">
                Şirkət məlumatları
              </h3>
              <p className="text-muted mt-1 text-[9px]">
                Hüquqi və ictimai profil məlumatları
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label>
              <span className="company-field-label">İctimai şirkət adı</span>
              <input
                className="portal-input"
                value={draft.organization}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    organization: event.target.value,
                  }))
                  setSaved(false)
                }}
                required
              />
            </label>
            <label>
              <span className="company-field-label">Hüquqi ad</span>
              <input
                className="portal-input"
                value={draft.legalName}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    legalName: event.target.value,
                  }))
                  setSaved(false)
                }}
                required
              />
            </label>
            <label>
              <span className="company-field-label flex items-center gap-1.5">
                <EnvelopeSimple size={14} /> E-poçt
              </span>
              <input
                className="portal-input"
                type="email"
                value={draft.email}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                  setSaved(false)
                }}
                required
              />
            </label>
            <label>
              <span className="company-field-label flex items-center gap-1.5">
                <Phone size={14} /> Telefon
              </span>
              <input
                className="portal-input"
                type="tel"
                value={draft.phone}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                  setSaved(false)
                }}
                required
              />
            </label>
            <label className="sm:col-span-2">
              <span className="company-field-label flex items-center gap-1.5">
                <Globe size={14} /> Vebsayt
              </span>
              <input
                className="portal-input"
                type="url"
                value={draft.website}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    website: event.target.value,
                  }))
                  setSaved(false)
                }}
                placeholder="https://company.az"
              />
            </label>
            <label className="sm:col-span-2">
              <span className="company-field-label flex items-center gap-1.5">
                <MapPin size={14} /> Ünvan
              </span>
              <input
                className="portal-input"
                value={draft.address}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    address: event.target.value,
                  }))
                  setSaved(false)
                }}
              />
            </label>
            <label className="sm:col-span-2">
              <span className="company-field-label">Şirkət haqqında</span>
              <textarea
                className="portal-input min-h-28 resize-y"
                value={draft.description}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                  setSaved(false)
                }}
                maxLength={280}
              />
              <span className="text-muted mt-1.5 block text-right text-[8px]">
                {draft.description.length}/280
              </span>
            </label>
          </div>
        </div>

        <div className="space-y-5">
          <article className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_55px_rgba(4,23,128,0.06)]">
            <div className="flex items-center gap-3">
              <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
                <ImageSquare size={20} weight="duotone" />
              </span>
              <div>
                <h3 className="text-ink text-sm font-bold">Şirkət loqosu</h3>
                <p className="text-muted mt-1 text-[9px]">PNG, JPG və ya SVG</p>
              </div>
            </div>

            <div className="border-line/30 bg-canvas/55 mt-5 grid min-h-40 place-items-center overflow-hidden rounded-2xl border border-dashed p-5">
              {draft.logoDataUrl ? (
                <img
                  src={draft.logoDataUrl}
                  alt="Şirkət loqosu önbaxışı"
                  className="max-h-24 max-w-full object-contain"
                />
              ) : (
                <span className="from-deep to-accent grid size-20 place-items-center rounded-2xl bg-gradient-to-br text-xl font-bold text-white">
                  {draft.organization
                    .split(' ')
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)}
                </span>
              )}
            </div>

            <label className="border-accent/30 bg-accent/8 text-brand hover:bg-accent dark:text-cyan mt-4 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors hover:text-white dark:hover:text-white">
              <UploadSimple size={17} weight="bold" />
              Yeni loqo yüklə
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                onChange={handleLogoChange}
                className="sr-only"
              />
            </label>
          </article>

          <article className="border-cyan/30 bg-cyan/8 rounded-3xl border p-5">
            <div className="flex items-start gap-3">
              <span className="bg-deep text-cyan grid size-10 shrink-0 place-items-center rounded-xl">
                <ShieldCheck size={20} weight="duotone" />
              </span>
              <div>
                <h3 className="text-ink text-sm font-bold">
                  Hesab təhlükəsizliyi
                </h3>
                <p className="text-muted mt-1 text-[9px] leading-5">
                  Aktiv administrator: {session?.email}. Korporativ məlumatlar
                  yalnız şirkət administratorlarına açıqdır.
                </p>
              </div>
            </div>
          </article>

          <button
            type="submit"
            className="bg-deep hover:bg-brand min-h-12 w-full rounded-2xl px-5 text-sm font-bold text-white shadow-[0_14px_36px_rgba(4,23,128,0.2)] transition-[background-color,transform] hover:-translate-y-0.5"
          >
            Dəyişiklikləri saxla
          </button>
        </div>
      </form>
    </section>
  )
}
