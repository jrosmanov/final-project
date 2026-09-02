import darkLogoSource from '@/assets/image/ebilet-logo-dark.png'

interface BrandLogoProps {
  className?: string
}

export function BrandLogo({ className = 'w-36' }: BrandLogoProps) {
  return (
    <span
      className={`brand-logo-frame inline-flex ${className}`}
      role="img"
      aria-label="eBilet Store"
    >
      <span className="brand-logo-crop">
        <img src={darkLogoSource} alt="" className="brand-logo-image" />
      </span>
    </span>
  )
}
