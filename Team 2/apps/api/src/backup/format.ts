import { z } from 'zod'

export const FORMAT = 'notevault.backup'
export const VERSION = 1

export const SALT_BYTES = 16
export const NONCE_BYTES = 12
export const TAG_BYTES = 16
export const ITEM_ID_BYTES = 16

export const LIMITS = {
  /** Largest accepted backup file, before base64 decoding. */
  fileBytes: 32 * 1024 * 1024,
  items: 2000,
  attachmentBytes: 8 * 1024 * 1024,
  plaintextBytes: 64 * 1024 * 1024,
  passphraseMin: 12,
  passphraseMax: 1024,
} as const

/**
 * scrypt needs 128 * N * r bytes. The parameters come from the file, so a
 * crafted backup could otherwise ask for gigabytes of memory.
 */
export const MAX_KDF_MEMORY = 128 * 1024 * 1024

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

function base64Of(bytes: number) {
  return z
    .string()
    .regex(BASE64)
    .refine((value) => Buffer.from(value, 'base64').length === bytes, {
      message: `expected ${bytes} bytes of base64`,
    })
}

export const kdfSchema = z
  .object({
    alg: z.literal('scrypt'),
    N: z.number().int().min(2 ** 14).max(2 ** 20),
    r: z.number().int().min(1).max(16),
    p: z.number().int().min(1).max(4),
    salt: base64Of(SALT_BYTES),
  })
  .refine((kdf) => 128 * kdf.N * kdf.r <= MAX_KDF_MEMORY, {
    message: 'KDF parameters exceed the memory budget',
  })

export type KdfParams = z.infer<typeof kdfSchema>

export const sealedItemSchema = z.object({
  id: base64Of(ITEM_ID_BYTES),
  ct: z.string().regex(BASE64).min(1),
  tag: base64Of(TAG_BYTES),
})

export type SealedItem = z.infer<typeof sealedItemSchema>

export const backupFileSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(VERSION),
  kdf: kdfSchema,
  cipher: z.literal('aes-256-gcm'),
  nonce: base64Of(NONCE_BYTES),
  items: z.array(sealedItemSchema).max(LIMITS.items),
  manifest: z.object({ alg: z.literal('hmac-sha256'), tag: base64Of(32) }),
})

export type BackupFile = z.infer<typeof backupFileSchema>

const timestamp = z
  .string()
  .min(1)
  .max(40)
  .refine((value) => Number.isFinite(Date.parse(value)), { message: 'expected an ISO timestamp' })

export const notePayloadSchema = z.object({
  kind: z.literal('note'),
  title: z.string().max(200),
  content: z.string().max(100_000),
  createdAt: timestamp,
  updatedAt: timestamp,
})

export const attachmentPayloadSchema = z.object({
  kind: z.literal('attachment'),
  note: base64Of(ITEM_ID_BYTES),
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(255),
  data: z.string().regex(BASE64),
})

export type NotePayload = z.infer<typeof notePayloadSchema>
export type AttachmentPayload = z.infer<typeof attachmentPayloadSchema>

/**
 * Canonical bytes of everything that is not an item. They are bound into every
 * item's AAD and into the manifest, so touching the header breaks the file.
 */
export function headerBytes(kdf: KdfParams): Buffer {
  return Buffer.from(
    [FORMAT, String(VERSION), kdf.alg, String(kdf.N), String(kdf.r), String(kdf.p), kdf.salt].join('\u0000'),
    'utf8',
  )
}
