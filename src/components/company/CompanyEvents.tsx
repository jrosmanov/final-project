import {
  CalendarDots,
  CheckCircle,
  Clock,
  MapPin,
  PencilSimple,
  Plus,
  Ticket,
  Trash,
  UsersThree,
} from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CompanyModal } from '@/components/company/CompanyModal'
import type {
  CompanyEventInput,
  CompanyEventRecord,
  CompanyEventStatus,
} from '@/context/CompanyPortalContext'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { useAuth } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const emptyEvent: CompanyEventInput = {
  title: '',
  date: '',
  endDate: '',
  venue: '',
  price: 'Ödənişsiz',
  capacity: 200,
  status: 'draft',
}

const statusLabels: Record<CompanyEventStatus, string> = {
  live: 'Aktiv',
  scheduled: 'Planlaşdırılıb',
  draft: 'Qaralama',
}

const statusStyles: Record<CompanyEventStatus, string> = {
  live: 'border-cyan/45 bg-cyan/14 text-brand dark:text-cyan',
  scheduled: 'border-accent/30 bg-accent/10 text-brand dark:text-cyan',
  draft: 'border-line/35 bg-canvas/70 text-muted',
}

function formatEventDate(date: string) {
  return new Intl.DateTimeFormat('az-AZ', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}

export function CompanyEvents() {
  const { events, addEvent, updateEvent, deleteEvent } = useCompanyPortal()
  const { pathname } = useLocation()
  const { account } = useAuth()
  const routeBase = pathname.startsWith('/super-admin')
    ? '/super-admin'
    : account?.type === 'company'
      ? `/${account.username}/dashboard`
      : '/company'
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CompanyEventRecord | null>(
    null,
  )
  const [draft, setDraft] = useState<CompanyEventInput>(emptyEvent)
  const [savedMessage, setSavedMessage] = useState('')
  useDocumentTitle('Tədbirlər | Şirkət paneli')

  function openEditModal(event: CompanyEventRecord) {
    const eventDraft: CompanyEventInput = {
      title: event.title,
      date: event.date,
      endDate: event.endDate,
      venue: event.venue,
      price: event.price,
      capacity: event.capacity,
      status: event.status,
    }
    setEditingEvent(event)
    setDraft(eventDraft)
    setModalOpen(true)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedDraft = {
      ...draft,
      endDate: draft.endDate || draft.date,
      price: draft.price.trim() || 'Ödənişsiz',
    }

    if (editingEvent) {
      void updateEvent(editingEvent.id, normalizedDraft)
      setSavedMessage('Tədbir məlumatları yeniləndi.')
    } else {
      void addEvent(normalizedDraft)
      setSavedMessage('Yeni tədbir yaradıldı.')
    }

    setModalOpen(false)
  }

  function handleDelete(companyEvent: CompanyEventRecord) {
    if (
      !window.confirm(
        `“${companyEvent.title}” tədbiri və əlaqəli biletlər silinsin?`,
      )
    )
      return
    void deleteEvent(companyEvent.id)
    setSavedMessage('Tədbir və əlaqəli əməliyyat məlumatları silindi.')
  }

  return (
    <section>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-accent text-[10px] font-bold tracking-[0.14em] uppercase">
            Tədbir portfeli
          </p>
          <h2 className="text-ink mt-2 text-3xl font-bold tracking-[-0.055em] sm:text-4xl">
            Tədbirləri planlayın
          </h2>
          <p className="text-muted mt-2 max-w-[62ch] text-sm leading-6">
            Tarix, məkan, tutum və bilet qiymətlərini bir mərkəzdən yaradın və
            yeniləyin.
          </p>
        </div>
        <Link
          to={`${routeBase}/events/create`}
          className="bg-deep hover:bg-brand flex min-h-11 w-fit items-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-[background-color,transform] hover:-translate-y-0.5"
        >
          <Plus size={17} weight="bold" />
          Yeni tədbir yarat
        </Link>
      </div>

      {savedMessage ? (
        <div
          className="border-cyan/40 bg-cyan/10 text-brand dark:text-cyan mt-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold"
          role="status"
        >
          <CheckCircle size={18} weight="fill" />
          {savedMessage}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {events.map((event) => {
          const capacityPercent = Math.min(
            100,
            Math.round((event.registered / event.capacity) * 100),
          )
          return (
            <article
              key={event.id}
              className="company-event-card border-line/30 bg-surface overflow-hidden rounded-3xl border shadow-[0_18px_52px_rgba(4,23,128,0.065)]"
            >
              <div className="grid min-h-full sm:grid-cols-[122px_minmax(0,1fr)]">
                <div className="company-event-date flex flex-row items-center gap-3 bg-[#041780] p-4 text-white sm:flex-col sm:items-start sm:justify-between sm:p-5">
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/12 bg-white/8">
                    <CalendarDots
                      className="text-cyan"
                      size={27}
                      weight="duotone"
                    />
                  </span>
                  <div>
                    <p className="text-3xl font-bold tracking-[-0.05em]">
                      {new Date(`${event.date}T12:00:00`).getDate()}
                    </p>
                    <p className="text-cyan mt-0.5 text-[9px] font-bold tracking-[0.12em] uppercase">
                      {new Intl.DateTimeFormat('az-AZ', {
                        month: 'short',
                      }).format(new Date(`${event.date}T12:00:00`))}
                    </p>
                    <p className="mt-1 text-[9px] text-white/42">
                      {new Date(`${event.date}T12:00:00`).getFullYear()}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-[8px] font-bold ${statusStyles[event.status]}`}
                      >
                        {statusLabels[event.status]}
                      </span>
                      <h3 className="text-ink mt-3 truncate text-lg font-bold tracking-[-0.03em]">
                        {event.title}
                      </h3>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(event)}
                        className="border-line/35 bg-canvas/60 text-muted hover:border-accent hover:text-brand grid size-10 place-items-center rounded-xl border transition-colors"
                        aria-label={`${event.title} tədbirini redaktə et`}
                      >
                        <PencilSimple size={17} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(event)}
                        className="border-line/35 bg-canvas/60 grid size-10 place-items-center rounded-xl border text-red-500 transition-colors hover:border-red-400 hover:bg-red-500/8"
                        aria-label={`${event.title} tədbirini sil`}
                      >
                        <Trash size={17} weight="bold" />
                      </button>
                    </div>
                  </div>

                  <div className="text-muted mt-4 grid gap-2 text-[10px] sm:grid-cols-2">
                    <span className="flex items-center gap-2">
                      <Clock className="text-accent" size={15} weight="fill" />
                      {formatEventDate(event.date)}
                    </span>
                    <span className="flex min-w-0 items-center gap-2">
                      <MapPin
                        className="text-accent shrink-0"
                        size={15}
                        weight="fill"
                      />
                      <span className="truncate">{event.venue}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Ticket className="text-accent" size={15} weight="fill" />
                      {event.price}
                    </span>
                    <span className="flex items-center gap-2">
                      <UsersThree
                        className="text-accent"
                        size={15}
                        weight="fill"
                      />
                      {event.registered} qeydiyyat
                    </span>
                  </div>

                  <div className="mt-auto pt-5">
                    <div className="text-muted flex justify-between text-[9px] font-semibold">
                      <span>Tutum</span>
                      <span>
                        {event.registered}/{event.capacity} · {capacityPercent}%
                      </span>
                    </div>
                    <div className="bg-line/15 mt-2 h-1.5 overflow-hidden rounded-full">
                      <div
                        className="from-brand to-cyan h-full rounded-full bg-gradient-to-r"
                        style={{ width: `${capacityPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      <CompanyModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingEvent ? 'Tədbiri redaktə et' : 'Yeni tədbir yarat'}
        description="Tədbirin əsas məlumatlarını, bilet qiymətini və yayımlanma statusunu təyin edin."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="company-field-label">Tədbirin adı</span>
            <input
              className="portal-input"
              value={draft.title}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              placeholder="Məsələn, Tech Leaders Forum"
              required
            />
          </label>
          <label>
            <span className="company-field-label">Başlama tarixi</span>
            <input
              className="portal-input cursor-pointer"
              type="date"
              value={draft.date}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  date: event.target.value,
                }))
              }
              required
            />
          </label>
          <label>
            <span className="company-field-label">Bitmə tarixi</span>
            <input
              className="portal-input cursor-pointer"
              type="date"
              value={draft.endDate}
              min={draft.date}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  endDate: event.target.value,
                }))
              }
            />
          </label>
          <label className="sm:col-span-2">
            <span className="company-field-label">Məkan</span>
            <input
              className="portal-input"
              value={draft.venue}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  venue: event.target.value,
                }))
              }
              placeholder="Məkan və ya tam ünvan"
              required
            />
          </label>
          <label>
            <span className="company-field-label">Bilet qiyməti</span>
            <input
              className="portal-input"
              value={draft.price}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  price: event.target.value,
                }))
              }
              placeholder="Ödənişsiz və ya ₼49"
              required
            />
          </label>
          <label>
            <span className="company-field-label">Tutum</span>
            <input
              className="portal-input"
              type="number"
              min={1}
              value={draft.capacity}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  capacity: Number(event.target.value),
                }))
              }
              required
            />
          </label>
          <label className="sm:col-span-2">
            <span className="company-field-label">Status</span>
            <select
              className="portal-input cursor-pointer"
              value={draft.status}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  status: event.target.value as CompanyEventStatus,
                }))
              }
            >
              <option value="draft">Qaralama</option>
              <option value="scheduled">Planlaşdırılıb</option>
              <option value="live">Aktiv</option>
            </select>
          </label>

          <div className="border-line/25 mt-2 flex flex-col-reverse gap-3 border-t pt-5 sm:col-span-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="border-line/40 text-muted hover:border-accent hover:text-ink min-h-11 rounded-xl border px-5 text-xs font-bold transition-colors"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              className="bg-deep hover:bg-brand min-h-11 rounded-xl px-5 text-xs font-bold text-white transition-colors"
            >
              {editingEvent ? 'Dəyişiklikləri saxla' : 'Tədbiri yarat'}
            </button>
          </div>
        </form>
      </CompanyModal>
    </section>
  )
}
