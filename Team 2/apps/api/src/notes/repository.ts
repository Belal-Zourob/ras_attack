import { pool } from '../db/client.js'

export interface Note {
  id: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface NoteInput {
  title: string
  content: string
}

export type SharePermission = 'read' | 'write'
export type NoteAccess = 'owner' | SharePermission

/** A note together with its owner and what the requesting user may do with it. */
export interface NoteDetail extends Note {
  owner: string
  access: NoteAccess
}

export interface SharedNote extends Note {
  owner: string
  permission: SharePermission
}

const COLUMNS = `id, title, content, created_at as "createdAt", updated_at as "updatedAt"`
const NOTE_COLUMNS = `n.id, n.title, n.content, n.created_at as "createdAt", n.updated_at as "updatedAt"`

export const notesRepository = {
  /**
   * Returns the owner's notes, optionally filtered by a free-text search over
   * title and content. The search term is passed as a bound parameter so it is
   * always treated as data, never as SQL.
   */
  async list(ownerId: string, query?: string): Promise<Note[]> {
    if (query && query.trim()) {
      const result = await pool.query<Note>(
        `select ${COLUMNS} from notes
         where owner_id = $1 and (title ilike $2 or content ilike $2)
         order by updated_at desc`,
        [ownerId, `%${query.trim()}%`],
      )
      return result.rows
    }
    const result = await pool.query<Note>(
      `select ${COLUMNS} from notes where owner_id = $1 order by updated_at desc`,
      [ownerId],
    )
    return result.rows
  },

  /** Notes other users have shared with this user. */
  async listShared(userId: string): Promise<SharedNote[]> {
    const result = await pool.query<SharedNote>(
      `select ${NOTE_COLUMNS}, u.username as owner, s.permission from shares s
       join notes n on n.id = s.note_id
       join users u on u.id = n.owner_id
       where s.recipient_id = $1
       order by n.updated_at desc`,
      [userId],
    )
    return result.rows
  },

  /** Returns the note if the user owns it or it has been shared with them. */
  async get(userId: string, id: string): Promise<NoteDetail | undefined> {
    const result = await pool.query<NoteDetail>(
      `select ${NOTE_COLUMNS}, u.username as owner,
         case when n.owner_id = $2 then 'owner' else s.permission::text end as access
       from notes n
       join users u on u.id = n.owner_id
       left join shares s on s.note_id = n.id and s.recipient_id = $2
       where n.id = $1 and (n.owner_id = $2 or s.id is not null)`,
      [id, userId],
    )
    return result.rows[0]
  },

  async create(ownerId: string, input: NoteInput): Promise<Note> {
    const result = await pool.query<Note>(
      `insert into notes (owner_id, title, content) values ($1, $2, $3)
       returning ${COLUMNS}`,
      [ownerId, input.title, input.content],
    )
    return result.rows[0]!
  },

  /** Updates the note if the user owns it or holds a write share; undefined otherwise. */
  async update(userId: string, id: string, input: NoteInput): Promise<NoteDetail | undefined> {
    const result = await pool.query(
      `update notes n set title = $3, content = $4, updated_at = now()
       where n.id = $1 and (n.owner_id = $2 or exists (
         select 1 from shares s
         where s.note_id = n.id and s.recipient_id = $2 and s.permission = 'write'
       ))`,
      [id, userId, input.title, input.content],
    )
    return (result.rowCount ?? 0) > 0 ? notesRepository.get(userId, id) : undefined
  },

  async delete(ownerId: string, id: string): Promise<boolean> {
    const result = await pool.query(`delete from notes where id = $1 and owner_id = $2`, [id, ownerId])
    return (result.rowCount ?? 0) > 0
  },
}
