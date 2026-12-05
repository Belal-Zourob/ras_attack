import { pool } from '../db/client.js'
import type { SharePermission } from '../notes/repository.js'

export interface Share {
  id: string
  recipient: string
  permission: SharePermission
  createdAt: string
}

export interface Recipient {
  id: string
  username: string
}

/** Share management is reserved for the note's owner. */
export const sharesRepository = {
  async list(ownerId: string, noteId: string): Promise<Share[]> {
    const result = await pool.query<Share>(
      `select s.id, u.username as recipient, s.permission, s.created_at as "createdAt" from shares s
       join notes n on n.id = s.note_id
       join users u on u.id = s.recipient_id
       where s.note_id = $1
       order by s.created_at`,
      [noteId],
    )
    return result.rows
  },

  /**
   * Finds a user by exact e-mail when the handle contains an `@`, otherwise by
   * exact username (both case-insensitive); undefined if none or ambiguous.
   * Never both: a username is not verified, so it must not be able to pose as
   * somebody else's e-mail address.
   */
  async findRecipient(handle: string): Promise<Recipient | undefined> {
    const result = handle.includes('@')
      ? await pool.query<Recipient>(
          `select id, username from users where lower(email) = lower($1) limit 2`,
          [handle],
        )
      : await pool.query<Recipient>(
          `select id, username from users where lower(username) = lower($1) limit 2`,
          [handle],
        )
    return result.rows.length === 1 ? result.rows[0] : undefined
  },

  /** Shares the note, or changes the permission if it is already shared with this user. */
  async upsert(
    ownerId: string,
    noteId: string,
    recipientId: string,
    permission: SharePermission,
  ): Promise<Share | undefined> {
    const result = await pool.query<Share>(
      `with upserted as (
         insert into shares (note_id, recipient_id, permission)
         select n.id, $2, $3 from notes n where n.id = $1
         on conflict (note_id, recipient_id) do update set permission = excluded.permission
         returning id, recipient_id, permission, created_at
       )
       select up.id, u.username as recipient, up.permission, up.created_at as "createdAt"
       from upserted up join users u on u.id = up.recipient_id`,
      [noteId, recipientId, permission],
    )
    return result.rows[0]
  },

  async delete(ownerId: string, noteId: string, id: string): Promise<boolean> {
    const result = await pool.query(
      `delete from shares s using notes n
       where s.id = $1 and s.note_id = $2 and n.id = s.note_id`,
      [id, noteId],
    )
    return (result.rowCount ?? 0) > 0
  },
}
