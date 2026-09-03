import cors from 'cors'
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import swaggerUi from 'swagger-ui-express'
import path from 'node:path'
import fs from 'node:fs'
import { optionalAuth } from './auth'
import { env, isProduction } from './env'
import { prisma } from './prisma'
import { openApiDocument } from './openapi'
import { authRouter } from './routes/auth'
import { companyRouter } from './routes/company'
import { meRouter } from './routes/me'
import { publicRouter } from './routes/public'
import { superAdminRouter } from './routes/superAdmin'
import { HttpError } from './utils'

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

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', time: new Date().toISOString() })
  } catch {
    res.status(503).json({ status: 'database-unavailable' })
  }
})

// API documentation: Swagger UI + the raw OpenAPI document.
app.get('/api/docs.json', (_req, res) => {
  res.json(openApiDocument)
})
app.use(
  '/api/docs',
  // Swagger UI loads its own inline styles/scripts, which helmet's default CSP blocks.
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

app.use('/api/auth', authRouter)
app.use('/api', optionalAuth, publicRouter)
app.use('/api/me', meRouter)
app.use('/api/company', companyRouter)
app.use('/api/super-admin', superAdminRouter)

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

app.use((req, res) => {
  res
    .status(404)
    .json({ error: `Endpoint tapılmadı: ${req.method} ${req.path}` })
})

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    return res
      .status(error.status)
      .json({ error: error.message, details: error.details })
  }

  const prismaError = error as { code?: string; meta?: { target?: string[] } }
  if (prismaError?.code === 'P2002') {
    return res.status(409).json({ error: 'Bu məlumat artıq mövcuddur.' })
  }
  if (prismaError?.code === 'P2025') {
    return res.status(404).json({ error: 'Qeyd tapılmadı.' })
  }

  console.error(error)
  res.status(500).json({ error: 'Serverdə gözlənilməz xəta baş verdi.' })
})

const server = app.listen(env.port, () => {
  console.log(`API listening on port ${env.port}`)
})

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))

export default app
