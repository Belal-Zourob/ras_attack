import { config } from './config.js'
import { migrate } from './db/migrate.js'
import { buildServer } from './server.js'

const app = await buildServer()

try {
  await migrate()
  await app.listen({ port: config.port, host: config.host })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
