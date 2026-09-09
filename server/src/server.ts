import { createApp } from './app'
import { env } from './config/env'
import { prisma } from './lib/prisma'

const app = createApp()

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
