import type { ReactNode } from 'react'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'

interface AppLayoutProps {
  children: ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="bg-canvas text-ink min-h-[100dvh] overflow-clip">
      <Navbar />
      <main id="main-content">{children}</main>
      <Footer />
    </div>
  )
}
