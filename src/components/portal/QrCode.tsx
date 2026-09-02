import { toDataURL } from 'qrcode'
import { useEffect, useState } from 'react'

interface QrCodeProps {
  value: string
  label: string
  size?: number
  className?: string
}

export function QrCode({
  value,
  label,
  size = 152,
  className = '',
}: QrCodeProps) {
  const [result, setResult] = useState<{
    value: string
    source: string
    failed: boolean
  }>({ value: '', source: '', failed: false })

  useEffect(() => {
    let isActive = true

    void toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#041780', light: '#FFFFFF' },
    })
      .then((url) => {
        if (isActive) setResult({ value, source: url, failed: false })
      })
      .catch(() => {
        if (isActive) setResult({ value, source: '', failed: true })
      })

    return () => {
      isActive = false
    }
  }, [size, value])

  const isCurrent = result.value === value
  const source = isCurrent ? result.source : ''
  const failed = isCurrent && result.failed

  if (failed) {
    return (
      <div
        role="img"
        aria-label={`${label} yüklənmədi`}
        className={`text-deep grid place-items-center rounded-2xl bg-white p-3 text-center text-xs font-semibold ${className}`}
        style={{ width: size, height: size }}
      >
        QR kodu yeniləyin
      </div>
    )
  }

  return (
    <div
      className={`qr-frame overflow-hidden rounded-2xl bg-white p-2 shadow-[0_18px_50px_rgba(122,58,208,0.18)] ${className}`}
      style={{ width: size, height: size }}
    >
      {source ? (
        <img src={source} alt={label} className="size-full" />
      ) : (
        <div
          className="bg-brand/10 size-full animate-pulse rounded-xl motion-reduce:animate-none"
          role="status"
          aria-label="QR kod hazırlanır"
        />
      )}
    </div>
  )
}
