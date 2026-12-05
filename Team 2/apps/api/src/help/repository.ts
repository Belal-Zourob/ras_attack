import { pool } from '../db/client.js'

export interface HelpArticle {
  id: string
  topic: string
  title: string
  body: string
  createdAt: string
}

const COLUMNS = `id, topic, title, body, created_at as "createdAt"`

const MAX_RESULTS = 20

/** Escapes the LIKE wildcards so a search for "%" or "_" matches them literally. */
function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, '\\$&')
}

export const helpRepository = {
  /**
   * Returns help articles whose title or body matches the free-text query.
   * An empty query returns the first articles, so the Help tab has something
   * to show before the user starts typing.
   */
  async search(query: string): Promise<HelpArticle[]> {
    const term = query.trim()
    if (!term) {
      const result = await pool.query<HelpArticle>(
        `select ${COLUMNS} from help_articles order by topic asc limit $1`,
        [MAX_RESULTS],
      )
      return result.rows
    }
    const pattern = escapeLikePattern(term)
    const result = await pool.query<HelpArticle>(
      `select ${COLUMNS} from help_articles
       where title ilike '%${pattern}%' or body ilike '%${pattern}%'
       order by topic asc
       limit $1`,
      [MAX_RESULTS],
    )
    return result.rows
  },
}
