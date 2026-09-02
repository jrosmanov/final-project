import { About } from '@/components/landing/About'
import { Contact } from '@/components/landing/Contact'
import { Hero } from '@/components/landing/Hero'
import { Pricing } from '@/components/landing/Pricing'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function LandingPage() {
  useDocumentTitle('TƏMAS | Tədbirləri əlaqəyə çevirin')

  return (
    <>
      <Hero />
      <About />
      <Pricing />
      <Contact />
    </>
  )
}
