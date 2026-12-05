import { randomBytes } from 'node:crypto'
import { cleanFilename, cleanMimeType } from '../attachments/metadata.js'
import { attachmentStorage } from '../attachments/storage.js'
import { pool } from '../db/client.js'
import { BackupError, defaultKdf, openBackup, sealBackup, type ItemPayload } from './crypto.js'
import {
  ITEM_ID_BYTES,
  LIMITS,
  attachmentPayloadSchema,
  notePayloadSchema,
  type BackupFile,
} from './format.js'

export interface ImportResult {
  notes: number
  attachments: number
}

interface NoteRow {
  id: string
  title: string
  content: string
  createdAt: string | Date
  updatedAt: string | Date
}

interface AttachmentRow {
  id: string
  noteId: string
  filename: string
  mimeType: string
  storageKey: string
}

interface PlannedNote {
  itemId: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

interface PlannedAttachment {
  noteItemId: string
  filename: string
  mimeType: string
  data: Buffer
}

function iso(value: string | Date): string {
  return new Date(value).toISOString()
}

function serializeNote(note: NoteRow): Buffer {
  return Buffer.from(
    JSON.stringify({
      kind: 'note',
      title: note.title,
      content: note.content,
      createdAt: iso(note.createdAt),
      updatedAt: iso(note.updatedAt),
    }),
    'utf8',
  )
}

function serializeAttachment(row: AttachmentRow, noteItemId: string, data: Buffer): Buffer {
  return Buffer.from(
    JSON.stringify({
      kind: 'attachment',
      note: noteItemId,
      filename: row.filename,
      mimeType: row.mimeType,
      data: data.toString('base64'),
    }),
    'utf8',
  )
}

/**
 * Reads the user's own vault (never shared notes) and returns the encrypted
 * backup file. Items get a random id instead of their database id: the format
 * does not depend on anything the server assigns.
 */
export async function exportVault(userId: string, passphrase: string): Promise<Buffer> {
  const noteRows = await pool.query<NoteRow>(
    `select id, title, content, created_at as "createdAt", updated_at as "updatedAt"
     from notes where owner_id = $1
     order by updated_at desc, id`,
    [userId],
  )
  const attachmentRows = await pool.query<AttachmentRow>(
    `select a.id, a.note_id as "noteId", a.filename, a.mime_type as "mimeType", a.storage_path as "storageKey"
     from attachments a
     join notes n on n.id = a.note_id
     where n.owner_id = $1
     order by a.created_at, a.id`,
    [userId],
  )

  const payloads: ItemPayload[] = []
  const noteItemIds = new Map<string, string>()

  for (const note of noteRows.rows) {
    const id = randomBytes(ITEM_ID_BYTES)
    noteItemIds.set(note.id, id.toString('base64'))
    payloads.push({ id, plaintext: serializeNote(note) })
  }

  for (const attachment of attachmentRows.rows) {
    const noteItemId = noteItemIds.get(attachment.noteId)
    const data = noteItemId ? await attachmentStorage.read(attachment.storageKey) : undefined
    if (!noteItemId || !data) continue
    if (data.length > LIMITS.attachmentBytes) {
      throw new BackupError(`Attachment "${attachment.filename}" is too large to back up`)
    }
    payloads.push({ id: randomBytes(ITEM_ID_BYTES), plaintext: serializeAttachment(attachment, noteItemId, data) })
  }

  const plaintextBytes = payloads.reduce((total, item) => total + item.plaintext.length, 0)
  if (plaintextBytes > LIMITS.plaintextBytes) {
    throw new BackupError('This vault is too large to back up in one file')
  }

  const file = await sealBackup(passphrase, defaultKdf(), payloads)
  return Buffer.from(JSON.stringify(file), 'utf8')
}

async function plan(file: BackupFile, passphrase: string) {
  const payloads = await openBackup(passphrase, file)
  const notes: PlannedNote[] = []
  const attachments: PlannedAttachment[] = []
  const seen = new Set<string>()
  let plaintextBytes = 0

  for (const payload of payloads) {
    plaintextBytes += payload.plaintext.length
    if (plaintextBytes > LIMITS.plaintextBytes) throw new BackupError('Backup is too large to import')

    let json: unknown
    try {
      json = JSON.parse(payload.plaintext.toString('utf8'))
    } catch {
      throw new BackupError('Backup contains an unreadable item')
    }

    const note = notePayloadSchema.safeParse(json)
    if (note.success) {
      notes.push({
        itemId: payload.id.toString('base64'),
        title: note.data.title,
        content: note.data.content,
        createdAt: note.data.createdAt,
        updatedAt: note.data.updatedAt,
      })
      continue
    }

    const attachment = attachmentPayloadSchema.safeParse(json)
    if (!attachment.success) throw new BackupError('Backup contains an unreadable item')
    if (attachment.data.data.length > Math.ceil(LIMITS.attachmentBytes / 3) * 4) {
      throw new BackupError('Backup contains an attachment that is too large')
    }

    const data = Buffer.from(attachment.data.data, 'base64')
    if (data.length > LIMITS.attachmentBytes) {
      throw new BackupError('Backup contains an attachment that is too large')
    }
    attachments.push({
      noteItemId: attachment.data.note,
      filename: cleanFilename(attachment.data.filename),
      mimeType: cleanMimeType(attachment.data.mimeType),
      data,
    })
  }

  for (const note of notes) {
    if (seen.has(note.itemId)) throw new BackupError('Backup contains duplicate items')
    seen.add(note.itemId)
  }
  for (const attachment of attachments) {
    if (!seen.has(attachment.noteItemId)) {
      throw new BackupError('Backup refers to a note that is not in the file')
    }
  }

  return { notes, attachments }
}

/**
 * Adds the backup's notes and attachments to the user's vault. Everything is
 * validated first; the rows, the files and the references are written in one
 * transaction, so a failure leaves the vault untouched.
 */
export async function importVault(userId: string, file: BackupFile, passphrase: string): Promise<ImportResult> {
  const { notes, attachments } = await plan(file, passphrase)
  if (notes.length === 0 && attachments.length === 0) return { notes: 0, attachments: 0 }

  const client = await pool.connect()
  const written: string[] = []

  try {
    await client.query('begin')

    const noteIds = new Map<string, string>()
    for (const note of notes) {
      const inserted = await client.query<{ id: string }>(
        `insert into notes (owner_id, title, content, created_at, updated_at)
         values ($1, $2, $3, $4, $5)
         returning id`,
        [userId, note.title, note.content, note.createdAt, note.updatedAt],
      )
      noteIds.set(note.itemId, inserted.rows[0]!.id)
    }

    for (const attachment of attachments) {
      const noteId = noteIds.get(attachment.noteItemId)!
      const storageKey = await attachmentStorage.save(attachment.data)
      written.push(storageKey)
      await client.query(
        `insert into attachments (note_id, filename, mime_type, size, storage_path)
         values ($1, $2, $3, $4, $5)`,
        [noteId, attachment.filename, attachment.mimeType, attachment.data.length, attachment.filename],
      )
    }

    await client.query('commit')
    return { notes: notes.length, attachments: attachments.length }
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    await Promise.all(written.map((key) => attachmentStorage.remove(key)))
    throw error
  } finally {
    client.release()
  }
}
