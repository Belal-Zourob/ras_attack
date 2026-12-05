import { pool } from '../db/client.js'

export interface Attachment {
  id: string
  noteId: string
  filename: string
  mimeType: string
  size: number
  createdAt: string
}

export interface StoredAttachment extends Attachment {
  storageKey: string
}

export interface AttachmentInput {
  noteId: string
  filename: string
  mimeType: string
  size: number
  storageKey: string
}

const COLUMNS = `a.id, a.note_id as "noteId", a.filename, a.mime_type as "mimeType", a.size,
  a.created_at as "createdAt"`

/**
 * Every lookup joins on the parent note and checks the caller's access to it:
 * owners and share recipients may read, only owners and write shares may delete.
 */
export const attachmentsRepository = {
  async list(userId: string, noteId: string): Promise<Attachment[]> {
    const result = await pool.query<Attachment>(
      `select ${COLUMNS} from attachments a
       join notes n on n.id = a.note_id
       where a.note_id = $1 and (n.owner_id = $2 or exists (
         select 1 from shares s where s.note_id = n.id and s.recipient_id = $2
       ))
       order by a.created_at`,
      [noteId, userId],
    )
    return result.rows
  },

  async count(noteId: string): Promise<number> {
    const result = await pool.query<{ count: number }>(
      `select count(*)::int as count from attachments where note_id = $1`,
      [noteId],
    )
    return result.rows[0]?.count ?? 0
  },

  async get(userId: string, noteId: string, id: string): Promise<StoredAttachment | undefined> {
    const result = await pool.query<StoredAttachment>(
      `select ${COLUMNS}, a.storage_path as "storageKey" from attachments a
       join notes n on n.id = a.note_id
       where a.id = $1 and a.note_id = $2 and (n.owner_id = $3 or exists (
         select 1 from shares s where s.note_id = n.id and s.recipient_id = $3
       ))`,
      [id, noteId, userId],
    )
    return result.rows[0]
  },

  async create(input: AttachmentInput): Promise<Attachment> {
    const result = await pool.query<Attachment>(
      `insert into attachments as a (note_id, filename, mime_type, size, storage_path)
       values ($1, $2, $3, $4, $5)
       returning ${COLUMNS}`,
      [input.noteId, input.filename, input.mimeType, input.size, input.storageKey],
    )
    return result.rows[0]!
  },

  /** Deletes the attachment and returns its storage key, or undefined if not found. */
  async delete(userId: string, noteId: string, id: string): Promise<string | undefined> {
    const result = await pool.query<{ storageKey: string }>(
      `delete from attachments a using notes n
       where a.id = $1 and a.note_id = $2 and n.id = a.note_id and (n.owner_id = $3 or exists (
         select 1 from shares s
         where s.note_id = n.id and s.recipient_id = $3 and s.permission = 'write'
       ))
       returning a.storage_path as "storageKey"`,
      [id, noteId, userId],
    )
    return result.rows[0]?.storageKey
  },

  async storageKeysForNote(ownerId: string, noteId: string): Promise<string[]> {
    const result = await pool.query<{ storageKey: string }>(
      `select a.storage_path as "storageKey" from attachments a
       join notes n on n.id = a.note_id
       where a.note_id = $1 and n.owner_id = $2`,
      [noteId, ownerId],
    )
    return result.rows.map((row) => row.storageKey)
  },
}
