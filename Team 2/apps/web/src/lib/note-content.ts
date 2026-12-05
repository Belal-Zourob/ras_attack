/**
 * Note content is stored as HTML produced by the rich-text editor. Notes written
 * before the editor existed are plain text, so both helpers accept either form.
 */

const looksLikeHtml = (content: string) => /^\s*</.test(content)

function escapeHtml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** Turns stored content into HTML the editor can load (plain text becomes one paragraph per line). */
export function toEditorHtml(content: string) {
  if (!content || looksLikeHtml(content)) return content
  return content
    .split(/\r?\n/)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('')
}

const BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, br, hr'

/** Plain-text version of a note for previews. Never renders the HTML. */
export function toPlainText(content: string) {
  if (!looksLikeHtml(content)) return content
  if (typeof DOMParser === 'undefined') return content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

  // DOMParser builds an inert document: no scripts run and no resources are fetched.
  const doc = new DOMParser().parseFromString(content, 'text/html')
  doc.body.querySelectorAll(BLOCK_SELECTOR).forEach((element) => element.after(' '))
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}
