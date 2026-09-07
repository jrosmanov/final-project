import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import fs from 'node:fs'
import path from 'node:path'
import swaggerUi from 'swagger-ui-express'
import { env, isProduction } from './config/env'
import { openApiDocument } from './docs/openapi'
import { forbidden } from './lib/http-error'
import { errorHandler, notFoundHandler } from './middlewares/error.middleware'
import { apiRouter } from './routes'
import { paymentWebhookRouter } from './routes/payment.routes'

const corsSettings: cors.CorsOptions = {
  credentials: true,
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Company-Id'],
}

function isSameHostOrigin(origin: string, host: string | undefined) {
  if (!host) return false
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(morgan(isProduction ? 'tiny' : 'dev'))

  // The FastAPI -> Express payment webhook is mounted before the global JSON
  // parser so it sees the exact raw request bytes (required for HMAC
  // verification). This route-specific parser does not affect other routes.
  app.use('/api/payments', paymentWebhookRouter)

  app.use(express.json({ limit: '8mb' })) // banners/logos arrive as data URLs
  app.use(express.urlencoded({ extended: true }))

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin
      const isAllowed =
        !origin ||
        isSameHostOrigin(origin, req.headers.host) ||
        env.corsOrigins.includes('*') ||
        env.corsOrigins.includes(origin)

      if (!isAllowed) {
        return callback(forbidden(`Origin ${origin} icazəli deyil.`))
      }

      callback(null, {
        ...corsSettings,
        // Echo an allowed browser origin; requests without Origin need no
        // CORS response header.
        origin: origin ?? false,
      })
    }),
  )

  // API documentation: Swagger UI + the raw OpenAPI document.
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiDocument)
  })
  app.use(
    '/api/docs',
    // Swagger UI ships inline styles/scripts that helmet's default CSP blocks.
    helmet.contentSecurityPolicy({
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
      },
    }),
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: 'TƏMAS API',
      swaggerOptions: { persistAuthorization: true },
    }),
  )

  app.use('/api', apiRouter)

  // Optionally serve the built SPA from the same service (single-service deploy).
  // __dirname is server/dist/src at runtime, so the repo root is three levels up.
  const clientDist =
    process.env.CLIENT_DIST ?? path.resolve(__dirname, '../../../dist')

  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist))
    app.get(/^\/(?!api).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'))
    })
  }

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
