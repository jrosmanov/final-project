import { Storefront } from '@phosphor-icons/react'
import { StandDirectory } from '@/components/stands/StandDirectory'
import { usePortal } from '@/hooks/usePortal'

const activeExhibitionEventId = 'ai-builders-weekend'

export function StandsDirectoryPanel() {
  const { role, allowGuestNetworking } = usePortal()
  const networkingAvailable = role === 'participant' || allowGuestNetworking

  return (
    <section>
      <div className="border-line/35 bg-surface/78 mb-6 flex flex-col gap-4 rounded-2xl border p-4 shadow-[0_18px_48px_rgba(4,23,128,0.07)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="from-deep to-accent grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white">
            <Storefront size={22} weight="fill" />
          </span>
          <div>
            <p className="text-ink text-sm font-bold">AI Builders Weekend</p>
            <p className="text-muted mt-1 text-xs leading-5">
              Zal A və Zal B üzrə sərgi xəritəsi və şirkət əlaqələri
            </p>
          </div>
        </div>
        <span
          className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-[11px] font-bold ${
            networkingAvailable
              ? 'border-cyan/55 bg-cyan/18 text-deep'
              : 'border-line/45 bg-canvas/70 text-muted'
          }`}
        >
          {networkingAvailable
            ? '1-on-1 görüşlər aktivdir'
            : 'Stendlərə baxış açıqdır'}
        </span>
      </div>

      <StandDirectory eventId={activeExhibitionEventId} />
    </section>
  )
}
