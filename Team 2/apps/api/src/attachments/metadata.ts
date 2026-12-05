/**
 * Sanitises attachment metadata. Every path that stores an attachment (upload
 * and backup restore) goes through these, so there is one source of truth.
 */

export function cleanFilename(raw: string): string {
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200)
  return name || 'attachment'
}

export function cleanMimeType(raw: string | undefined): string {
  const type = raw?.split(';')[0]?.trim().toLowerCase() ?? ''
  return /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/.test(type) ? type : 'application/octet-stream'
}
