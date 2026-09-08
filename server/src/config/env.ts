import 'dotenv/config'

const isProductionEnvironment = process.env.NODE_ENV === 'production'

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required(
    'JWT_SECRET',
    isProductionEnvironment ? undefined : 'dev-only-secret',
  ),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  jwtRefreshSecret: required(
    'JWT_REFRESH_SECRET',
    isProductionEnvironment ? undefined : 'dev-only-refresh-secret',
  ),
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  refreshCookieName: process.env.REFRESH_COOKIE_NAME ?? 'temas-refresh-token',
  refreshCookieMaxAgeMs:
    Number(process.env.REFRESH_COOKIE_MAX_AGE_DAYS ?? 30) * 24 * 60 * 60 * 1000,
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    // Render supplies bare hostnames; browsers always send a scheme.
    .map((origin) =>
      origin === '*' || /^https?:\/\//i.test(origin)
        ? origin
        : `https://${origin}`,
    ),
  superAdmin: {
    username: process.env.SUPER_ADMIN_USERNAME ?? 'superadmin',
    password: process.env.SUPER_ADMIN_PASSWORD ?? 'ChangeMe#2026',
    name: process.env.SUPER_ADMIN_NAME ?? 'Super Admin',
    email: process.env.SUPER_ADMIN_EMAIL ?? null,
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY?.trim() || null,
    fromEmail: process.env.RESEND_FROM_EMAIL?.trim() || null,
    // Gmail cannot be used as the Resend From domain. Keeping it as Reply-To
    // preserves the requested contact address while From uses a verified domain.
    replyToEmail:
      process.env.RESEND_REPLY_TO_EMAIL?.trim() ||
      'novruzzadetunar44@gmail.com',
  },
}

export const isProduction = env.nodeEnv === 'production'
