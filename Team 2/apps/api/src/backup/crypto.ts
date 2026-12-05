import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'
import {
  FORMAT,
  NONCE_BYTES,
  SALT_BYTES,
  VERSION,
  headerBytes,
  type BackupFile,
  type KdfParams,
  type SealedItem,
} from './format.js'
import { withScryptSlot } from './limits.js'

/** Anything the caller may show the user: wrong passphrase, tampered file, bad parameters. */
export class BackupError extends Error {}

export interface ItemPayload {
  /** Item id, 16 random bytes. Other items refer to it; it is not a database id. */
  id: Buffer
  plaintext: Buffer
}

/** OWASP minimum for scrypt: 128 * N * r = 128 MiB, exactly MAX_KDF_MEMORY. */
const DEFAULT_KDF = { N: 2 ** 17, r: 8, p: 1 }
const MANIFEST_INFO = 'notevault/backup/v1/manifest'

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>

export function defaultKdf(): KdfParams {
  return { alg: 'scrypt', ...DEFAULT_KDF, salt: randomBytes(SALT_BYTES).toString('base64') }
}

export async function masterKey(passphrase: string, kdf: KdfParams): Promise<Buffer> {
  const memory = 128 * kdf.N * kdf.r
  try {
    return await withScryptSlot(() =>
      scryptAsync(passphrase.normalize('NFKC'), Buffer.from(kdf.salt, 'base64'), 32, {
        N: kdf.N,
        r: kdf.r,
        p: kdf.p,
        maxmem: memory + 64 * 1024 * 1024,
      }),
    )
  } catch {
    throw new BackupError('Backup could not be decrypted')
  }
}

function headerHash(kdf: KdfParams): Buffer {
  return createHash('sha256').update(headerBytes(kdf)).digest()
}

/** Binds the item to its position and to the header it belongs to. */
function itemAad(kdf: KdfParams, id: Buffer, index: number, total: number): Buffer {
  const position = Buffer.alloc(8)
  position.writeUInt32BE(index, 0)
  position.writeUInt32BE(total, 4)
  return createHash('sha256').update(headerBytes(kdf)).update(id).update(position).digest()
}

function manifestTag(master: Buffer, kdf: KdfParams, items: SealedItem[]): Buffer {
  const key = Buffer.from(hkdfSync('sha256', master, headerHash(kdf), MANIFEST_INFO, 32))
  const hmac = createHmac('sha256', key)
  hmac.update(headerBytes(kdf))
  for (const item of items) {
    hmac.update(Buffer.from(item.id, 'base64'))
    hmac.update(Buffer.from(item.ct, 'base64'))
    hmac.update(Buffer.from(item.tag, 'base64'))
  }
  return hmac.digest()
}

function sealItem(
  master: Buffer,
  kdf: KdfParams,
  nonce: Buffer,
  payload: ItemPayload,
  index: number,
  total: number,
): SealedItem {
  const cipher = createCipheriv('aes-256-gcm', master, nonce)
  cipher.setAAD(itemAad(kdf, payload.id, index, total))
  const ct = Buffer.concat([cipher.update(payload.plaintext), cipher.final()])
  return {
    id: payload.id.toString('base64'),
    ct: ct.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  }
}

/** Encrypts every item and seals the item list with a MAC. */
export async function sealBackup(passphrase: string, kdf: KdfParams, payloads: ItemPayload[]): Promise<BackupFile> {
  const master = await masterKey(passphrase, kdf)

  // A fresh nonce for the export. It is stored in the header, so the restore
  // side never has to guess it, and because every export also gets a fresh
  // random salt, two backups can never share a counter.
  const nonce = randomBytes(NONCE_BYTES)

  const items = payloads.map((payload, index) => sealItem(master, kdf, nonce, payload, index, payloads.length))

  return {
    format: FORMAT,
    version: VERSION,
    kdf,
    cipher: 'aes-256-gcm',
    nonce: nonce.toString('base64'),
    items,
    manifest: { alg: 'hmac-sha256', tag: manifestTag(master, kdf, items).toString('base64') },
  }
}

function openItem(
  master: Buffer,
  kdf: KdfParams,
  nonce: Buffer,
  item: SealedItem,
  index: number,
  total: number,
): ItemPayload {
  const id = Buffer.from(item.id, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', master, nonce)
  decipher.setAAD(itemAad(kdf, id, index, total))
  decipher.setAuthTag(Buffer.from(item.tag, 'base64'))
  const plaintext = Buffer.concat([decipher.update(Buffer.from(item.ct, 'base64')), decipher.final()])
  return { id, plaintext }
}

/**
 * Verifies the manifest before decrypting anything, then decrypts every item.
 * The error message is the same for a wrong passphrase, a tampered tag and a
 * broken manifest: the caller gets no oracle.
 */
export async function openBackup(passphrase: string, file: BackupFile): Promise<ItemPayload[]> {
  const master = await masterKey(passphrase, file.kdf)

  const expected = manifestTag(master, file.kdf, file.items)
  const actual = Buffer.from(file.manifest.tag, 'base64')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new BackupError('Backup could not be decrypted')
  }

  const nonce = Buffer.from(file.nonce, 'base64')
  try {
    return file.items.map((item, index) => openItem(master, file.kdf, nonce, item, index, file.items.length))
  } catch {
    throw new BackupError('Backup could not be decrypted')
  }
}
