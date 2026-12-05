import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { config } from '../config.js'

/**
 * Attachment contents live on disk under a random key; the user-supplied
 * filename is only stored as metadata and never used to build a path.
 */
export const attachmentStorage = {
  async save(data: Buffer): Promise<string> {
    await mkdir(config.uploadDir, { recursive: true })
    const key = randomUUID()
    await writeFile(join(config.uploadDir, key), data, { flag: 'wx', mode: 0o600 })
    return key
  },

  async read(key: string): Promise<Buffer | undefined> {
    try {
      return await readFile(join(config.uploadDir, key))
    } catch {
      return undefined
    }
  },

  async remove(key: string): Promise<void> {
    await rm(join(config.uploadDir, key), { force: true })
  },
}
