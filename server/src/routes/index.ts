import { Router } from 'express'
import { asyncHandler } from '../lib/async-handler'
import { optionalAuth } from '../middlewares/auth.middleware'
import { checkDatabase } from '../services/platform.service'
import { adminRouter } from './admin.routes'
import { authRouter } from './auth.routes'
import { catalogRouter } from './catalog.routes'
import { companyRouter } from './company.routes'
import { meRouter } from './me.routes'

/** Mounts every resource router under a single /api namespace. */
export const apiRouter = Router()

apiRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    try {
      await checkDatabase()
      res.json({ status: 'ok', time: new Date().toISOString() })
    } catch {
      res.status(503).json({ status: 'database-unavailable' })
    }
  }),
)

apiRouter.use('/auth', authRouter)
apiRouter.use('/me', meRouter)
apiRouter.use('/company', companyRouter)
apiRouter.use('/super-admin', adminRouter)

// Public catalogue is mounted last so its bare paths do not shadow the
// namespaced routers above.
apiRouter.use('/', optionalAuth, catalogRouter)
