import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { notesRepository } from '../notes/repository.js'
import { sharesRepository } from '../shares/repository.js'

const noteParams = z.object({ id: z.string().uuid() })
const shareParams = z.object({ id: z.string().uuid(), shareId: z.string().uuid() })
const shareBody = z.object({
  recipient: z.string().trim().min(1).max(254),
  permission: z.enum(['read', 'write']).default('read'),
})

export const sharesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  app.get('/shared', async (request) => notesRepository.listShared(request.currentUser.id))

  app.get('/notes/:id/shares', async (request, reply) => {
    const { id } = noteParams.parse(request.params)
    const note = await notesRepository.get(request.currentUser.id, id)
    if (!note) return reply.code(404).send({ error: 'Note not found' })
    if (note.access === 'read') return reply.code(403).send({ error: 'Only the owner can manage sharing' })
    return sharesRepository.list(request.currentUser.id, id)
  })

  app.post('/notes/:id/shares', async (request, reply) => {
    const { id } = noteParams.parse(request.params)
    const { recipient, permission } = shareBody.parse(request.body)
    const note = await notesRepository.get(request.currentUser.id, id)
    if (!note) return reply.code(404).send({ error: 'Note not found' })
    if (note.access === 'read') return reply.code(403).send({ error: 'Only the owner can manage sharing' })

    const user = await sharesRepository.findRecipient(recipient)
    if (!user) {
      return reply
        .code(404)
        .send({ error: 'No user found. They need to sign in to NoteVault at least once.' })
    }
    if (user.id === request.currentUser.id) {
      return reply.code(400).send({ error: 'You cannot share a note with yourself' })
    }

    const share = await sharesRepository.upsert(request.currentUser.id, id, user.id, permission)
    if (!share) return reply.code(404).send({ error: 'Note not found' })
    return reply.code(201).send(share)
  })

  app.delete('/notes/:id/shares/:shareId', async (request, reply) => {
    const { id, shareId } = shareParams.parse(request.params)
    const note = await notesRepository.get(request.currentUser.id, id)
    if (!note) return reply.code(404).send({ error: 'Note not found' })
    if (note.access === 'read') return reply.code(403).send({ error: 'Only the owner can manage sharing' })
    if (!(await sharesRepository.delete(request.currentUser.id, id, shareId))) {
      return reply.code(404).send({ error: 'Share not found' })
    }
    return reply.code(204).send()
  })
}
