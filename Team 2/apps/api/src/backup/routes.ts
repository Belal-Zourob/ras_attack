import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { z } from 'zod'
import { BackupError } from './crypto.js'
import { LIMITS, backupFileSchema } from './format.js'
import { rateLimit, type RateLimitedAction } from './limits.js'
import { exportVault, importVault } from './service.js'

const passphrase = z.string().min(LIMITS.passphraseMin).max(LIMITS.passphraseMax)
const exportBody = z.object({ passphrase })
const importBody = z.object({ passphrase, file: z.string().min(1) })

/** base64 of the largest accepted file, with room for the JSON wrapper. */
const MAX_BASE64_LENGTH = Math.ceil(LIMITS.fileBytes / 3) * 4

function readFile(base64: string) {
  if (base64.length > MAX_BASE64_LENGTH) throw new BackupError('Backup file is too large')
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.length === 0 || bytes.length > LIMITS.fileBytes) throw new BackupError('Backup file is too large')

  let json: unknown
  try {
    json = JSON.parse(bytes.toString('utf8'))
  } catch {
    throw new BackupError('This is not a NoteVault backup file')
  }

  const parsed = backupFileSchema.safeParse(json)
  if (!parsed.success) throw new BackupError('This is not a NoteVault backup file')
  return parsed.data
}

/** Returns a 429 reply when the user is over budget, and undefined otherwise. */
function tooMany(reply: FastifyReply, userId: string, action: RateLimitedAction) {
  const retryAfter = rateLimit(userId, action)
  if (retryAfter === undefined) return undefined
  return reply
    .code(429)
    .header('Retry-After', String(retryAfter))
    .send({ error: 'Too many backup requests. Try again later.' })
}

export const backupRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  app.post('/backup/export', async (request, reply) => {
    const limited = tooMany(reply, request.currentUser.id, 'export')
    if (limited) return limited

    const { passphrase } = exportBody.parse(request.body)
    const file = await exportVault(request.currentUser.id, passphrase)
    const name = `notevault-${new Date().toISOString().slice(0, 10)}.nvb`

    return reply
      .header('Content-Type', 'application/octet-stream')
      .header('Content-Disposition', `attachment; filename="${name}"`)
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(file)
  })

  app.post('/backup/import', { bodyLimit: MAX_BASE64_LENGTH + 8 * 1024 * 1024 }, async (request, reply) => {
    const limited = tooMany(reply, request.currentUser.id, 'import')
    if (limited) return limited

    const { passphrase, file } = importBody.parse(request.body)
    try {
      return await importVault(request.currentUser.id, readFile(file), passphrase)
    } catch (error) {
      if (!(error instanceof BackupError)) throw error
      request.log.warn({ message: error.message }, 'backup import rejected')
      return reply.code(400).send({ error: error.message })
    }
  })
}
