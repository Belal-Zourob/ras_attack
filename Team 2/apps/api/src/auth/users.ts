import { pool } from '../db/client.js'

export interface AppUser {
  id: string
  subject: string
  username: string
  email: string | null
}

export interface IdentityClaims {
  subject: string
  username: string
  email?: string
}

/**
 * Looks up the user by their identity-provider subject, creating the account
 * (and a welcome note) on first login. Keyed on `subject`, so a renamed
 * username in the IdP still maps to the same local account.
 */
export async function upsertUser(claims: IdentityClaims): Promise<AppUser> {
  // Usernames are never verified. One that looks like an e-mail address could
  // pose as somebody else's address when a note is shared by e-mail.
  if (claims.username.includes('@')) {
    throw new Error('Username must not contain "@"')
  }

  const bySubject = await pool.query<AppUser>(
    `select id, subject, username, email from users where subject = $1`,
    [claims.subject],
  )
  if (bySubject.rows[0]) {
    const user = bySubject.rows[0]
    if (user.username !== claims.username || user.email !== (claims.email ?? null)) {
      const updated = await pool.query<AppUser>(
        `update users set username = $2, email = $3 where id = $1
         returning id, subject, username, email`,
        [user.id, claims.username, claims.email ?? null],
      )
      return updated.rows[0]!
    }
    return user
  }

  // The subject is the identity. A username that already belongs to another
  // subject must not be re-linked: usernames are mutable and can be reassigned
  // in the identity provider, which would hand the previous owner's notes to
  // whoever registers that name next. Treat it as an identity conflict.
  const byUsername = await pool.query(
    `select 1 from users where username = $1`,
    [claims.username],
  )
  if (byUsername.rows[0]) {
    throw new Error('Identity conflict: username is already bound to another subject')
  }

  const created = await pool.query<AppUser>(
    `insert into users (subject, username, email) values ($1, $2, $3)
     returning id, subject, username, email`,
    [claims.subject, claims.username, claims.email ?? null],
  )
  const user = created.rows[0]!

  await pool.query(
    `insert into notes (owner_id, title, content) values ($1, $2, $3)`,
    [
      user.id,
      'Welcome to NoteVault',
      `Hi ${claims.username}, this is your personal vault.\n\nEverything you write here is yours. Use the search box to find notes quickly, and share individual notes with other users when you want to.`,
    ],
  )

  return user
}
