import cors from '@fastify/cors'
import Fastify, { type FastifyError } from 'fastify'
import { ZodError } from 'zod'
import { authPlugin } from './auth/plugin.js'
import { config } from './config.js'
import { attachmentsRoutes } from './routes/attachments.js'
import { authRoutes } from './routes/auth.js'
import { healthRoutes } from './routes/health.js'
import { helpRoutes } from './routes/help.js'
import { notesRoutes } from './routes/notes.js'
import { sharesRoutes } from './routes/shares.js'
import { backupRoutes } from './backup/routes.js'

export async function buildServer() {
  const app = Fastify({ logger: { level: 'info' } })

  await app.register(cors, { origin: config.webOrigin, credentials: true })
  await app.register(authPlugin)

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: 'Invalid request', issues: error.issues })
    }
    // Client errors raised by Fastify itself, e.g. 413 for an oversized upload.
    const { statusCode, message } = error as FastifyError
    if (statusCode && statusCode < 500) {
      return reply.code(statusCode).send({ error: message })
    }
    app.log.error(error)
    return reply.code(500).send({ error: 'Internal server error' })
  })

  await app.register(healthRoutes)
  await app.register(authRoutes)
  await app.register(helpRoutes)
  await app.register(notesRoutes)
  await app.register(attachmentsRoutes)
  await app.register(sharesRoutes)
  await app.register(backupRoutes)

  return app
}
