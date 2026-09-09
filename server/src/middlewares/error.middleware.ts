import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../lib/http-error'

/** Terminal 404 handler for unmatched API paths. */
export function notFoundHandler(req: Request, res: Response) {
  res
    .status(404)
    .json({ error: `Endpoint tapılmadı: ${req.method} ${req.path}` })
}

/** Converts thrown errors into consistent JSON responses. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof HttpError) {
    return res
      .status(error.status)
      .json({ error: error.message, details: error.details })
  }

  const requestError = error as { status?: number; type?: string }
  if (
    requestError?.status === 413 ||
    requestError?.type === 'entity.too.large'
  ) {
    return res.status(413).json({
      error:
        'Yüklənən fayllar çox böyükdür. Sorğunun ümumi ölçüsü 8 MB-dan az olmalıdır.',
    })
  }

  const prismaError = error as { code?: string }
  if (prismaError?.code === 'P2000') {
    return res.status(400).json({
      error: 'Göndərilən sahələrdən biri icazə verilən ölçüdən böyükdür.',
    })
  }
  if (prismaError?.code === 'P2002') {
    return res.status(409).json({ error: 'Bu məlumat artıq mövcuddur.' })
  }
  if (prismaError?.code === 'P2025') {
    return res.status(404).json({ error: 'Qeyd tapılmadı.' })
  }

  console.error(error)
  res.status(500).json({ error: 'Serverdə gözlənilməz xəta baş verdi.' })
}
