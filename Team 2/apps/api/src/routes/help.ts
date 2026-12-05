import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { helpRepository } from '../help/repository.js'

const searchBody = z.object({ q: z.string().max(200).default('') })

export const helpRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  app.post('/help/search', async (request) => {
    const { q } = searchBody.parse(request.body)
    try {
      return await helpRepository.search(q)
    } catch (error) {
      request.log.error({ err: error }, 'help search failed')
      return []
    }
  })
}
