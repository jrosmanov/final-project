import {
  Check,
  Copy,
  Key,
  Plus,
  ShieldCheck,
  Trash,
} from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { CompanyModal } from '@/components/company/CompanyModal'
import type { SupporterAccount } from '@/context/CompanyPortalContext'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function CompanySupporters() {
  const { supporters, addSupporter, deleteSupporter } = useCompanyPortal()
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [supporterToDelete, setSupporterToDelete] =
    useState<SupporterAccount | null>(null)
  const [generatedSupporter, setGeneratedSupporter] =
    useState<SupporterAccount | null>(null)
  const [copiedToken, setCopiedToken] = useState('')
  const [copyError, setCopyError] = useState('')
  useDocumentTitle('Dəstəkçilər | Şirkət paneli')

  async function handleCreateSupporter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const name = formData.get('name')
    const email = formData.get('email')
    const createdSupporter = await addSupporter({
      name: typeof name === 'string' ? name.trim() : '',
      email: typeof email === 'string' ? email.trim() : '',
    })
    setGeneratedSupporter(createdSupporter)
  }

  async function handleCopy(supporter: SupporterAccount) {
    const loginLink = `${window.location.origin}/supporter/login?id=${supporter.id}`
    try {
      await navigator.clipboard.writeText(loginLink)
      setCopiedToken(supporter.token)
      setCopyError('')
      window.setTimeout(() => setCopiedToken(''), 1800)
    } catch {
      setCopyError('Linki köçürmək mümkün olmadı. Brauzer icazəsini yoxlayın.')
    }
  }

  async function handleCopyCredentials(supporter: SupporterAccount) {
    const loginLink = `${window.location.origin}/supporter/login?id=${supporter.id}`
    const credentials = `Dəstəkçi ID: ${supporter.id}\nŞifrə: ${supporter.password}\nGiriş linki: ${loginLink}`
    try {
      await navigator.clipboard.writeText(credentials)
      setCopiedToken('credentials')
      setCopyError('')
    } catch {
      setCopyError(
        'Məlumatları köçürmək mümkün olmadı. Brauzer icazəsini yoxlayın.',
      )
    }
  }

  function confirmDelete() {
    if (!supporterToDelete) return
    void deleteSupporter(supporterToDelete.id)
    setSupporterToDelete(null)
  }

  return (
    <section>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
            Giriş komandası
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Dəstəkçi hesabları
          </h2>
          <p className="text-muted mt-2 max-w-[66ch] text-sm leading-6">
            Check-in əməkdaşları üçün məhdud giriş hesabları yaradın və unikal
            giriş linklərini təhlükəsiz paylaşın.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setGeneratedSupporter(null)
            setCopiedToken('')
            setCreateModalOpen(true)
          }}
          className="bg-deep hover:bg-brand flex min-h-11 w-fit items-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-[background-color,transform] hover:-translate-y-0.5"
        >
          <Plus size={17} weight="bold" />
          Dəstəkçi yarat
        </button>
      </div>

      <div className="border-accent/25 bg-accent/7 mt-6 flex flex-col gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="bg-deep text-cyan grid size-12 shrink-0 place-items-center rounded-2xl">
          <ShieldCheck size={24} weight="duotone" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-ink text-sm font-bold">
            Məhdud əməliyyat girişi
          </h3>
          <p className="text-muted mt-1 text-[10px] leading-5">
            Dəstəkçilər yalnız QR yoxlama və giriş təsdiqi funksiyalarını görür;
            tədbir və iştirakçı məlumatlarını dəyişə bilmirlər.
          </p>
        </div>
        <div className="flex gap-6 sm:text-right">
          <div>
            <p className="text-ink text-xl font-bold">{supporters.length}</p>
            <p className="text-muted text-[9px]">Ümumi hesab</p>
          </div>
          <div>
            <p className="text-accent text-xl font-bold">
              {
                supporters.filter((supporter) => supporter.status === 'active')
                  .length
              }
            </p>
            <p className="text-muted text-[9px]">Hazırda aktiv</p>
          </div>
        </div>
      </div>

      {copyError ? (
        <p
          className="mt-4 rounded-xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-xs text-red-600 dark:text-red-300"
          role="alert"
        >
          {copyError}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {supporters.map((supporter) => (
          <article
            key={supporter.id}
            className="border-line/30 bg-surface rounded-3xl border p-5 shadow-[0_18px_50px_rgba(4,23,128,0.06)] sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="from-deep to-accent grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-[10px] font-bold text-white">
                {supporter.name
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-ink truncate text-sm font-bold">
                    {supporter.name}
                  </h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[8px] font-bold ${
                      supporter.status === 'active'
                        ? 'border-cyan/40 bg-cyan/12 text-brand dark:text-cyan'
                        : 'border-line/35 bg-canvas/60 text-muted'
                    }`}
                  >
                    {supporter.status === 'active'
                      ? 'Aktiv'
                      : 'İstifadə edilməyib'}
                  </span>
                </div>
                <p className="text-muted mt-1 truncate text-[10px]">
                  {supporter.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupporterToDelete(supporter)}
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-red-500/20 text-red-500 transition-colors hover:bg-red-500/8"
                aria-label={`${supporter.name} hesabını sil`}
              >
                <Trash size={16} weight="bold" />
              </button>
            </div>

            <div className="border-line/25 bg-canvas/55 mt-5 rounded-2xl border p-3.5">
              <div className="flex items-center gap-2">
                <Key className="text-accent shrink-0" size={17} weight="fill" />
                <code className="text-ink min-w-0 flex-1 truncate font-sans text-[10px] font-bold tracking-[0.08em]">
                  {supporter.id}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(supporter)}
                  className="border-accent/25 bg-accent/8 text-brand hover:bg-accent flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[9px] font-bold transition-colors hover:text-white"
                  aria-label={`${supporter.name} üçün giriş linkini köçür`}
                >
                  {copiedToken === supporter.token ? (
                    <Check size={14} weight="bold" />
                  ) : (
                    <Copy size={14} weight="bold" />
                  )}
                  {copiedToken === supporter.token
                    ? 'Köçürüldü'
                    : 'Linki köçür'}
                </button>
              </div>
            </div>

            <div className="text-muted mt-4 flex flex-wrap justify-between gap-2 text-[9px]">
              <span>Yaradılıb: {supporter.createdAt}</span>
              <span>Son aktivlik: {supporter.lastActive}</span>
            </div>
          </article>
        ))}
      </div>

      <CompanyModal
        open={createModalOpen}
        onOpenChange={(open) => {
          setCreateModalOpen(open)
          if (!open) setGeneratedSupporter(null)
        }}
        title={
          generatedSupporter
            ? 'Dəstəkçi hesabı hazırdır'
            : 'Yeni dəstəkçi hesabı'
        }
        description={
          generatedSupporter
            ? 'Bu pəncərəni bağlamazdan əvvəl məlumatları əməkdaşla təhlükəsiz paylaşın.'
            : 'Sistem bu əməkdaş üçün ID, şifrə və birbaşa giriş linki yaradacaq.'
        }
      >
        {generatedSupporter ? (
          <div>
            <div className="border-cyan/35 bg-cyan/8 rounded-2xl border p-4">
              <div className="space-y-3">
                <div>
                  <p className="text-muted text-[9px]">Dəstəkçi ID</p>
                  <code className="text-ink mt-1 block font-sans text-sm font-bold tracking-[0.08em]">
                    {generatedSupporter.id}
                  </code>
                </div>
                <div className="border-cyan/20 border-t pt-3">
                  <p className="text-muted text-[9px]">Şifrə</p>
                  <code className="text-ink mt-1 block font-sans text-sm font-bold tracking-[0.08em]">
                    {generatedSupporter.password}
                  </code>
                </div>
                <div className="border-cyan/20 border-t pt-3">
                  <p className="text-muted text-[9px]">Birbaşa giriş URL</p>
                  <code className="text-brand dark:text-cyan mt-1 block font-sans text-[10px] font-semibold break-all">
                    {`${window.location.origin}/supporter/login?id=${generatedSupporter.id}`}
                  </code>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCredentials(generatedSupporter)}
              className="bg-deep hover:bg-brand mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-colors"
            >
              {copiedToken === 'credentials' ? (
                <Check size={17} weight="bold" />
              ) : (
                <Copy size={17} weight="bold" />
              )}
              {copiedToken === 'credentials'
                ? 'Məlumatlar köçürüldü'
                : 'Giriş məlumatlarını köçür'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreateSupporter} className="space-y-4">
            <label className="block">
              <span className="company-field-label">Ad və soyad</span>
              <input
                name="name"
                className="portal-input"
                placeholder="Əməkdaşın tam adı"
                required
              />
            </label>
            <label className="block">
              <span className="company-field-label">E-poçt</span>
              <input
                name="email"
                type="email"
                className="portal-input"
                placeholder="gate.staff@company.az"
                required
              />
            </label>
            <div className="border-line/25 flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="border-line/40 text-muted hover:border-accent min-h-11 rounded-xl border px-5 text-xs font-bold"
              >
                Ləğv et
              </button>
              <button
                type="submit"
                className="bg-deep hover:bg-brand min-h-11 rounded-xl px-5 text-xs font-bold text-white transition-colors"
              >
                Hesabı yarat
              </button>
            </div>
          </form>
        )}
      </CompanyModal>

      <CompanyModal
        open={Boolean(supporterToDelete)}
        onOpenChange={(open) => {
          if (!open) setSupporterToDelete(null)
        }}
        title="Dəstəkçi hesabını sil?"
        description={`${supporterToDelete?.name ?? 'Bu əməkdaş'} giriş linkini dərhal itirəcək. Bu əməliyyatı geri qaytarmaq mümkün deyil.`}
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setSupporterToDelete(null)}
            className="border-line/40 text-muted hover:border-accent min-h-11 rounded-xl border px-5 text-xs font-bold"
          >
            Saxla
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            className="min-h-11 rounded-xl bg-red-600 px-5 text-xs font-bold text-white transition-colors hover:bg-red-700"
          >
            Hesabı sil
          </button>
        </div>
      </CompanyModal>
    </section>
  )
}
