import type { FastifyPluginAsync } from 'fastify'
import { isDatabaseReachable } from '../db/client.js'

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async () => ({
    status: 'ok',
    database: (await isDatabaseReachable()) ? 'up' : 'down',
    time: new Date().toISOString(),
  }))
}
