import {
  ArrowCounterClockwise,
  CheckCircle,
  ImageSquare,
  SpinnerGap,
  UploadSimple,
  WarningCircle,
} from '@phosphor-icons/react'
import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'

export type ScanResultStatus = 'success' | 'already' | 'invalid'

interface QrImageUploaderProps {
  onScan: (qrToken: string) => ScanResultStatus | Promise<ScanResultStatus>
}

type UploadStatus =
  | 'idle'
  | 'decoding'
  | 'checking'
  | 'success'
  | 'already'
  | 'invalid'
  | 'decode-error'
  | 'error'

function extractQrToken(value: string) {
  const decoded = value.trim()
  if (!decoded || decoded.length > 512) return null

  try {
    const url = new URL(decoded)
    const queryToken =
      url.searchParams.get('qrToken') ??
      url.searchParams.get('token') ??
      url.searchParams.get('qr')
    if (queryToken?.trim()) return queryToken.trim().slice(0, 512)

    const pathToken = url.pathname.split('/').filter(Boolean).at(-1) ?? ''
    return pathToken.trim().slice(0, 512) || null
  } catch {
    return decoded
  }
}

async function decodeQrImage(file: File) {
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = objectUrl
    await image.decode()

    const maxDimension = 2000
    const scale = Math.min(
      1,
      maxDimension / Math.max(image.naturalWidth, image.naturalHeight),
    )
    const width = Math.max(1, Math.round(image.naturalWidth * scale))
    const height = Math.max(1, Math.round(image.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null

    context.drawImage(image, 0, 0, width, height)
    const pixels = context.getImageData(0, 0, width, height)
    return (
      jsQR(pixels.data, width, height, { inversionAttempts: 'attemptBoth' })
        ?.data ?? null
    )
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function QrImageUploader({ onScan }: QrImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const operationRef = useRef(0)
  const [status, setStatus] = useState<UploadStatus>('idle')
  const [fileName, setFileName] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )

  function reset() {
    operationRef.current += 1
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')
    setFileName('')
    setStatus('idle')
    if (inputRef.current) inputRef.current.value = ''
  }

  async function processFile(file: File) {
    const operation = ++operationRef.current
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(URL.createObjectURL(file))
    setFileName(file.name)
    setStatus('decoding')

    try {
      const decodedValue = await decodeQrImage(file)
      if (operation !== operationRef.current) return
      const qrToken = decodedValue ? extractQrToken(decodedValue) : null
      if (!qrToken) {
        setStatus('decode-error')
        return
      }

      setStatus('checking')
      const result = await onScan(qrToken)
      if (operation === operationRef.current) setStatus(result)
    } catch {
      if (operation === operationRef.current) setStatus('error')
    }
  }

  const busy = status === 'decoding' || status === 'checking'
  const result = {
    success: {
      title: 'Check-in uğurla tamamlandı',
      detail: 'İstifadəçinin giriş məlumatı qeydə alındı.',
      className: 'border-cyan/45 bg-cyan/12 text-brand dark:text-cyan',
      icon: CheckCircle,
    },
    already: {
      title: 'İstifadəçi artıq qeydiyyatdan keçib',
      detail: 'Bu QR ilə daha əvvəl check-in edilib.',
      className:
        'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      icon: WarningCircle,
    },
    invalid: {
      title: 'Belə bir istifadəçi yoxdur',
      detail:
        'QR bu təşkilatın təsdiqlənmiş qeydiyyatlarından heç birinə aid deyil.',
      className:
        'border-red-500/30 bg-red-500/8 text-red-600 dark:text-red-300',
      icon: WarningCircle,
    },
    'decode-error': {
      title: 'QR kod oxunmadı',
      detail: 'Aydın QR şəkli seçib yenidən cəhd edin.',
      className:
        'border-red-500/30 bg-red-500/8 text-red-600 dark:text-red-300',
      icon: WarningCircle,
    },
    error: {
      title: 'Check-in tamamlanmadı',
      detail: 'Serverlə əlaqə zamanı xəta baş verdi. Yenidən cəhd edin.',
      className:
        'border-red-500/30 bg-red-500/8 text-red-600 dark:text-red-300',
      icon: WarningCircle,
    },
  }[status as Exclude<UploadStatus, 'idle' | 'decoding' | 'checking'>]

  return (
    <article className="border-line/30 bg-surface overflow-hidden rounded-3xl border shadow-[0_18px_55px_rgba(4,23,128,0.08)]">
      <div className="border-line/25 flex items-center justify-between gap-3 border-b p-5">
        <div>
          <p className="text-accent text-[9px] font-bold tracking-[0.13em] uppercase">
            QR check-in
          </p>
          <h2 className="text-ink mt-1 text-base font-bold">QR şəkli yüklə</h2>
        </div>
        <span className="bg-accent/10 text-brand dark:text-cyan grid size-10 place-items-center rounded-xl">
          <ImageSquare size={21} weight="duotone" />
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <label
          className={`border-line/45 bg-canvas/45 hover:border-accent flex min-h-64 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${busy ? 'pointer-events-none opacity-70' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void processFile(file)
            }}
          />
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Yüklənmiş QR önizləməsi"
              className="max-h-48 max-w-full rounded-xl object-contain"
            />
          ) : (
            <span className="bg-accent/10 text-brand dark:text-cyan grid size-14 place-items-center rounded-2xl">
              <UploadSimple size={27} weight="duotone" />
            </span>
          )}
          <span className="text-ink mt-4 text-xs font-bold">
            {fileName || 'QR şəkli seçin'}
          </span>
          <span className="text-muted mt-1 text-[9px] leading-4">
            Şəkil seçildikdən sonra QR avtomatik oxunacaq və check-in ediləcək.
          </span>
        </label>

        {busy ? (
          <div
            className="border-cyan/35 bg-cyan/9 text-brand dark:text-cyan mt-4 flex items-center gap-3 rounded-2xl border p-3.5"
            role="status"
          >
            <SpinnerGap
              className="animate-spin motion-reduce:animate-none"
              size={19}
              weight="bold"
            />
            <p className="text-[11px] font-bold">
              {status === 'decoding'
                ? 'QR şəkli oxunur...'
                : 'Check-in yoxlanılır...'}
            </p>
          </div>
        ) : result ? (
          <div
            className={`mt-4 flex items-start gap-3 rounded-2xl border p-3.5 ${result.className}`}
            role="status"
            aria-live="polite"
          >
            <result.icon className="mt-0.5 shrink-0" size={19} weight="fill" />
            <div>
              <p className="text-[11px] font-bold">{result.title}</p>
              <p className="mt-1 text-[9px] leading-4 opacity-75">
                {result.detail}
              </p>
            </div>
          </div>
        ) : null}

        {fileName ? (
          <button
            type="button"
            onClick={reset}
            disabled={busy}
            className="border-line/40 text-ink hover:border-accent mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors disabled:opacity-45"
          >
            <ArrowCounterClockwise size={17} weight="bold" /> Başqa QR oxut
          </button>
        ) : null}
      </div>
    </article>
  )
}
