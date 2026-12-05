import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { attachmentsRepository } from '../attachments/repository.js'
import { cleanFilename, cleanMimeType } from '../attachments/metadata.js'
import { attachmentStorage } from '../attachments/storage.js'
import { notesRepository } from '../notes/repository.js'

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
const MAX_ATTACHMENTS_PER_NOTE = 25

/** Image types the browser may render inline. SVG is excluded: it can carry script. */
const INLINE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])

const noteParams = z.object({ id: z.string().uuid() })
const attachmentParams = z.object({ id: z.string().uuid(), attachmentId: z.string().uuid() })
const uploadQuery = z.object({ filename: z.string().min(1).max(255) })

function contentDisposition(type: 'inline' | 'attachment', filename: string): string {
  const fallback = filename.replace(/[^\x20-\x7e]|["\\]/g, '_')
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

export const attachmentsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  // Uploads are sent as the raw file body, whatever its type.
  app.removeAllContentTypeParsers()
  app.addContentTypeParser('*', { parseAs: 'buffer' }, (_request, body, done) => done(null, body))

  app.get('/notes/:id/attachments', async (request, reply) => {
    const { id } = noteParams.parse(request.params)
    if (!(await notesRepository.get(request.currentUser.id, id))) {
      return reply.code(404).send({ error: 'Note not found' })
    }
    return attachmentsRepository.list(request.currentUser.id, id)
  })

  app.post('/notes/:id/attachments', { bodyLimit: MAX_ATTACHMENT_BYTES }, async (request, reply) => {
    const { id } = noteParams.parse(request.params)
    const { filename } = uploadQuery.parse(request.query)
    const note = await notesRepository.get(request.currentUser.id, id)
    if (!note) return reply.code(404).send({ error: 'Note not found' })
    if (note.access === 'read') {
      return reply.code(403).send({ error: 'You only have view access to this note' })
    }

    const data = request.body
    if (!Buffer.isBuffer(data) || data.length === 0) {
      return reply.code(400).send({ error: 'File is empty' })
    }
    if ((await attachmentsRepository.count(id)) >= MAX_ATTACHMENTS_PER_NOTE) {
      return reply.code(409).send({ error: `A note can have at most ${MAX_ATTACHMENTS_PER_NOTE} attachments` })
    }

    const storageKey = await attachmentStorage.save(data)
    try {
      const attachment = await attachmentsRepository.create({
        noteId: id,
        filename: cleanFilename(filename),
        mimeType: cleanMimeType(request.headers['content-type']),
        size: data.length,
        storageKey,
      })
      return reply.code(201).send(attachment)
    } catch (error) {
      await attachmentStorage.remove(storageKey)
      throw error
    }
  })

  app.get('/notes/:id/attachments/:attachmentId', async (request, reply) => {
    const { id, attachmentId } = attachmentParams.parse(request.params)
    const attachment = await attachmentsRepository.get(request.currentUser.id, id, attachmentId)
    const data = attachment && (await attachmentStorage.read(attachment.storageKey))
    if (!attachment || !data) return reply.code(404).send({ error: 'Attachment not found' })

    const inline = INLINE_TYPES.has(attachment.mimeType)
    return reply
      .header('Content-Type', attachment.mimeType)
      .header('Content-Disposition', contentDisposition(inline ? 'inline' : 'attachment', attachment.filename))
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "default-src 'none'; sandbox")
      .header('Cache-Control', 'private, no-store')
      .send(data)
  })

  app.delete('/notes/:id/attachments/:attachmentId', async (request, reply) => {
    const { id, attachmentId } = attachmentParams.parse(request.params)
    const storageKey = await attachmentsRepository.delete(request.currentUser.id, id, attachmentId)
    if (!storageKey) return reply.code(404).send({ error: 'Attachment not found' })
    await attachmentStorage.remove(storageKey)
    return reply.code(204).send()
  })
}
