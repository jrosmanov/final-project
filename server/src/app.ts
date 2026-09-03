import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import fs from 'node:fs'
import path from 'node:path'
import swaggerUi from 'swagger-ui-express'
import { env, isProduction } from './config/env'
import { openApiDocument } from './docs/openapi'
import { errorHandler, notFoundHandler } from './middlewares/error.middleware'
import { apiRouter } from './routes'

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(express.json({ limit: '8mb' })) // banners/logos arrive as data URLs
  app.use(express.urlencoded({ extended: true }))
  app.use(morgan(isProduction ? 'tiny' : 'dev'))

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests and server-to-server calls have no Origin header.
        if (!origin) return callback(null, true)
        if (env.corsOrigins.includes('*')) return callback(null, true)
        if (env.corsOrigins.includes(origin)) return callback(null, true)
        callback(new Error(`Origin ${origin} icazəli deyil.`))
      },
      credentials: true,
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
