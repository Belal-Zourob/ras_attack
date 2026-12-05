export interface Note {
  id: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export type NoteInput = Pick<Note, 'title' | 'content'>

export type SharePermission = 'read' | 'write'
export type NoteAccess = 'owner' | SharePermission

/** A single note as returned by GET/PUT /notes/:id, including what the current user may do with it. */
export interface NoteDetail extends Note {
  owner: string
  access: NoteAccess
}

export interface SharedNote extends Note {
  owner: string
  permission: SharePermission
}

export interface Share {
  id: string
  recipient: string
  permission: SharePermission
  createdAt: string
}

export interface CurrentUser {
  id: string
  username: string
  email: string | null
}

export interface Attachment {
  id: string
  noteId: string
  filename: string
  mimeType: string
  size: number
  createdAt: string
}

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

export interface HelpArticle {
  id: string
  topic: string
  title: string
  body: string
  createdAt: string
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    // Only declare JSON when there is a body: the API rejects an empty JSON body.
    headers: { ...(init?.body !== undefined && { 'Content-Type': 'application/json' }), ...init?.headers },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(response.status, body.error ?? response.statusText)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  getCurrentUser: () => request<CurrentUser>('/auth/me'),
  logout: () => request<{ logoutUrl: string }>('/auth/logout', { method: 'POST' }),

  listNotes: (query?: string) =>
    request<Note[]>(`/notes${query ? `?q=${encodeURIComponent(query)}` : ''}`),
  searchHelp: (query: string) =>
    request<HelpArticle[]>('/help/search', { method: 'POST', body: JSON.stringify({ q: query }) }),
  getNote: (id: string) => request<NoteDetail>(`/notes/${encodeURIComponent(id)}`),
  createNote: (input: NoteInput) => request<Note>('/notes', { method: 'POST', body: JSON.stringify(input) }),
  updateNote: (id: string, input: NoteInput) =>
    request<NoteDetail>(`/notes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteNote: (id: string) => request<void>(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  listAttachments: (noteId: string) => request<Attachment[]>(`/notes/${encodeURIComponent(noteId)}/attachments`),
  uploadAttachment: (noteId: string, file: File) =>
    request<Attachment>(
      `/notes/${encodeURIComponent(noteId)}/attachments?filename=${encodeURIComponent(file.name)}`,
      { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } },
    ),
  deleteAttachment: (noteId: string, id: string) =>
    request<void>(`/notes/${encodeURIComponent(noteId)}/attachments/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  listSharedNotes: () => request<SharedNote[]>('/shared'),
  listShares: (noteId: string) => request<Share[]>(`/notes/${encodeURIComponent(noteId)}/shares`),
  shareNote: (noteId: string, recipient: string, permission: SharePermission) =>
    request<Share>(`/notes/${encodeURIComponent(noteId)}/shares`, {
      method: 'POST',
      body: JSON.stringify({ recipient, permission }),
    }),
  revokeShare: (noteId: string, id: string) =>
    request<void>(`/notes/${encodeURIComponent(noteId)}/shares/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

export function attachmentUrl(noteId: string, id: string) {
  return `/api/notes/${encodeURIComponent(noteId)}/attachments/${encodeURIComponent(id)}`
}

/** Full-page navigation to the backend, which starts the OAuth login. */
export function startLogin(returnTo: string) {
  window.location.href = `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`
}
