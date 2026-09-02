import {
  CalendarCheck,
  CalendarDots,
  CheckCircle,
  Clock,
  PaperPlaneTilt,
  UserCircle,
  XCircle,
} from '@phosphor-icons/react'

type MeetingStatus = 'Pending' | 'Accepted' | 'Declined'

const meetings: Array<{
  id: number
  person: string
  initials: string
  direction: 'Gələn' | 'Göndərilən'
  date: string
  time: string
  topic: string
  status: MeetingStatus
}> = [
  {
    id: 1,
    person: 'Aylin Məmmədli',
    initials: 'AM',
    direction: 'Gələn',
    date: '22 Avqust',
    time: '14:20',
    topic: 'React Native və frontend platformaları',
    status: 'Accepted',
  },
  {
    id: 2,
    person: 'Leyla Qasımova',
    initials: 'LQ',
    direction: 'Göndərilən',
    date: '22 Avqust',
    time: '15:10',
    topic: 'Dizayn sistemi əməkdaşlığı',
    status: 'Pending',
  },
  {
    id: 3,
    person: 'Murad Əliyev',
    initials: 'MƏ',
    direction: 'Gələn',
    date: '23 Avqust',
    time: '11:40',
    topic: 'Məhsul komandalarında platforma işi',
    status: 'Pending',
  },
  {
    id: 4,
    person: 'Nərgiz Vəliyeva',
    initials: 'NV',
    direction: 'Göndərilən',
    date: '23 Avqust',
    time: '13:00',
    topic: 'B2B məhsullarında inkişaf prosesi',
    status: 'Declined',
  },
]

const statusStyles: Record<MeetingStatus, string> = {
  Pending: 'border-accent/30 bg-accent/10 text-brand portal-accent-text',
  Accepted: 'border-cyan/45 bg-cyan/15 text-deep portal-success-text',
  Declined: 'border-brand/20 bg-brand/7 text-muted',
}

const statusLabels: Record<MeetingStatus, string> = {
  Pending: 'Gözləyir',
  Accepted: 'Qəbul edilib',
  Declined: 'İmtina edilib',
}

function StatusIcon({ status }: { status: MeetingStatus }) {
  if (status === 'Accepted') return <CheckCircle size={17} weight="fill" />
  if (status === 'Declined') return <XCircle size={17} weight="fill" />
  return <Clock size={17} weight="fill" />
}

export function MeetingsPanel() {
  return (
    <section>
      <div>
        <p className="text-brand portal-accent-text flex items-center gap-2 text-xs font-semibold">
          <CalendarCheck size={17} weight="fill" />
          İştirakçı Bölməsi
        </p>
        <h1 className="text-ink mt-1 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Görüşlər və Sorğular
        </h1>
        <p className="text-muted mt-2 max-w-[65ch] text-sm leading-6">
          Gələn və göndərilən 1-on-1 networking sorğularını bir yerdə izləyin.
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
          <p className="text-muted text-xs">Gözləyən sorğular</p>
          <p className="text-ink mt-1 text-2xl font-semibold">2</p>
        </div>
        <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
          <p className="text-muted text-xs">Qəbul edilən</p>
          <p className="text-ink mt-1 text-2xl font-semibold">1</p>
        </div>
        <div className="border-line/35 bg-surface/76 rounded-2xl border p-4 backdrop-blur-xl">
          <p className="text-muted text-xs">Bu tədbirdə</p>
          <p className="text-ink mt-1 text-2xl font-semibold">4</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3">
        {meetings.map((meeting) => (
          <article
            key={meeting.id}
            className="border-line/35 bg-surface/76 grid gap-4 rounded-2xl border p-4 shadow-[0_14px_42px_rgba(122,58,208,0.065)] backdrop-blur-xl sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5"
          >
            <span className="from-brand to-accent grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-sm font-bold text-white">
              {meeting.initials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-ink font-semibold">{meeting.person}</h2>
                <span className="text-muted flex items-center gap-1 text-[10px] font-semibold">
                  {meeting.direction === 'Gələn' ? (
                    <UserCircle size={14} />
                  ) : (
                    <PaperPlaneTilt size={14} />
                  )}
                  {meeting.direction}
                </span>
              </div>
              <p className="text-muted mt-1 text-xs leading-5">
                {meeting.topic}
              </p>
              <p className="text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                <span className="flex items-center gap-1.5">
                  <CalendarDots size={14} />
                  {meeting.date}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} />
                  {meeting.time}
                </span>
              </p>
            </div>
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusStyles[meeting.status]}`}
            >
              <StatusIcon status={meeting.status} />
              {statusLabels[meeting.status]}
            </span>
          </article>
        ))}
      </div>
    </section>
  )
}
