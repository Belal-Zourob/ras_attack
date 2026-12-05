import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { attachmentsRepository } from '../attachments/repository.js'
import { attachmentStorage } from '../attachments/storage.js'
import { notesRepository } from '../notes/repository.js'

const noteBody = z.object({
  title: z.string().max(200).default(''),
  content: z.string().max(100_000).default(''),
})

const idParams = z.object({ id: z.string().uuid() })
const listQuery = z.object({ q: z.string().max(200).optional() })

export const notesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  app.get('/notes', async (request) => {
    const { q } = listQuery.parse(request.query)
    return notesRepository.list(request.currentUser.id, q)
  })

  app.get('/notes/:id', async (request, reply) => {
    const { id } = idParams.parse(request.params)
    const note = await notesRepository.get(request.currentUser.id, id)
    if (!note) return reply.code(404).send({ error: 'Note not found' })
    return note
  })

  app.post('/notes', async (request, reply) => {
    const note = await notesRepository.create(request.currentUser.id, noteBody.parse(request.body))
    return reply.code(201).send(note)
  })

  app.put('/notes/:id', async (request, reply) => {
    const { id } = idParams.parse(request.params)
    const note = await notesRepository.update(request.currentUser.id, id, noteBody.parse(request.body))
    if (note) return note
    if (await notesRepository.get(request.currentUser.id, id)) {
      return reply.code(403).send({ error: 'You only have view access to this note' })
    }
    return reply.code(404).send({ error: 'Note not found' })
  })

  app.delete('/notes/:id', async (request, reply) => {
    const { id } = idParams.parse(request.params)
    // Rows cascade with the note; the files on disk have to be removed by hand.
    const storageKeys = await attachmentsRepository.storageKeysForNote(request.currentUser.id, id)
    if (!(await notesRepository.delete(request.currentUser.id, id))) {
      return reply.code(404).send({ error: 'Note not found' })
    }
    await Promise.all(storageKeys.map((key) => attachmentStorage.remove(key)))
    return reply.code(204).send()
  })
}
