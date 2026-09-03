import 'dotenv/config'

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
    process.env.NODE_ENV === 'production' ? undefined : 'dev-only-secret',
  ),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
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
}

export const isProduction = env.nodeEnv === 'production'
