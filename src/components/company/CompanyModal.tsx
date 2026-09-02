import * as Dialog from '@radix-ui/react-dialog'
import { X } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

interface CompanyModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
  size?: 'md' | 'lg'
}

export function CompanyModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  size = 'md',
}: CompanyModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="company-dialog-overlay fixed inset-0 z-50 bg-[#020d48]/68 backdrop-blur-sm" />
        <Dialog.Content
          className={`company-dialog-content border-line/40 bg-surface fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border p-5 shadow-[0_34px_110px_rgba(4,23,128,0.34)] sm:p-7 ${
            size === 'lg' ? 'max-w-3xl' : 'max-w-xl'
          }`}
        >
          <div className="pr-12">
            <Dialog.Title className="text-ink text-xl font-bold tracking-[-0.03em] sm:text-2xl">
              {title}
            </Dialog.Title>
            <Dialog.Description className="text-muted mt-2 text-sm leading-6">
              {description}
            </Dialog.Description>
          </div>
          <Dialog.Close
            className="border-line/40 bg-canvas/70 text-muted hover:border-accent hover:text-ink absolute top-5 right-5 grid size-10 place-items-center rounded-xl border transition-colors"
            aria-label="Pəncərəni bağla"
          >
            <X size={18} weight="bold" />
          </Dialog.Close>
          <div className="mt-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
