import { BrandLogo } from '@/components/common/BrandLogo'

export function Footer() {
  return (
    <footer className="border-cyan/15 bg-deep border-t text-white">
      <div className="text-cyan/80 mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <div className="flex items-center gap-4">
          <BrandLogo className="w-[142px]" />
          <span>ilə hər görüş dəyər qazanır.</span>
        </div>
        <p>© 2026 Bütün hüquqlar qorunur.</p>
      </div>
    </footer>
  )
}
