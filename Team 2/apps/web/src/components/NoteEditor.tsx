'use client'

import { AttachmentsPanel, Badge, Button, Card, SharePanel, formatRelativeDate } from '@notes/ui'
import { ArrowLeft, Save, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  api,
  attachmentUrl,
  MAX_ATTACHMENT_BYTES,
  type Attachment,
  type NoteDetail,
  type Share,
  type SharePermission,
} from '@/lib/api'
import { RichTextEditor } from './editor/RichTextEditor'

export function NoteEditor({ note }: { note?: NoteDetail }) {
  const router = useRouter()
  const [title, setTitle] = useState(note?.title ?? '')
  const [content, setContent] = useState(note?.content ?? '')
  const [savedAt, setSavedAt] = useState(note?.updatedAt)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string>()

  const [baseline, setBaseline] = useState({ title: note?.title ?? '', content: note?.content ?? '' })

  const dirty = title !== baseline.title || content !== baseline.content

  // A new note is always the user's own; existing notes may have been shared with them.
  const isOwner = !note || note.access === 'owner'
  const canEdit = !note || note.access !== 'read'

  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [uploading, setUploading] = useState(false)
  const noteId = note?.id

  const [shares, setShares] = useState<Share[]>([])
  const [sharing, setSharing] = useState(false)
  const [shareError, setShareError] = useState<string>()

  useEffect(() => {
    if (!noteId) return
    api
      .listAttachments(noteId)
      .then(setAttachments)
      .catch((e: Error) => setError(e.message))
  }, [noteId])

  useEffect(() => {
    if (!noteId || !isOwner) return
    api
      .listShares(noteId)
      .then(setShares)
      .catch((e: Error) => setShareError(e.message))
  }, [noteId, isOwner])

  async function upload(files: FileList) {
    if (!noteId) return
    setError(undefined)
    const tooLarge = Array.from(files).find((file) => file.size > MAX_ATTACHMENT_BYTES)
    if (tooLarge) {
      setError(`${tooLarge.name} is larger than ${MAX_ATTACHMENT_BYTES / 1024 / 1024} MB.`)
      return
    }
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        const created = await api.uploadAttachment(noteId, file)
        setAttachments((prev) => [...prev, created])
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  async function removeAttachment(id: string) {
    if (!noteId || !confirm('Remove this attachment?')) return
    setError(undefined)
    try {
      await api.deleteAttachment(noteId, id)
      setAttachments((prev) => prev.filter((attachment) => attachment.id !== id))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function share(recipient: string, permission: SharePermission) {
    if (!noteId) return
    setShareError(undefined)
    setSharing(true)
    try {
      const saved = await api.shareNote(noteId, recipient, permission)
      setShares((prev) => [...prev.filter((existing) => existing.id !== saved.id), saved])
    } catch (e) {
      setShareError((e as Error).message)
    } finally {
      setSharing(false)
    }
  }

  async function revokeShare(id: string) {
    if (!noteId) return
    setShareError(undefined)
    try {
      await api.revokeShare(noteId, id)
      setShares((prev) => prev.filter((existing) => existing.id !== id))
    } catch (e) {
      setShareError((e as Error).message)
    }
  }

  async function save() {
    setSaving(true)
    setError(undefined)
    try {
      if (note) {
        const updated = await api.updateNote(note.id, { title, content })
        setSavedAt(updated.updatedAt)
        setBaseline({ title: updated.title, content: updated.content })
      } else {
        const created = await api.createNote({ title, content })
        router.replace(`/vault/${created.id}`)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!note || !confirm('Delete this note? This cannot be undone.')) return
    setDeleting(true)
    try {
      await api.deleteNote(note.id)
      router.push('/vault')
    } catch (e) {
      setError((e as Error).message)
      setDeleting(false)
    }
  }

  const backHref = isOwner ? '/vault' : '/shared'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-900">
          <ArrowLeft className="size-4" /> {isOwner ? 'Back to vault' : 'Back to shared notes'}
        </Link>
        {note && !isOwner && (
          <Badge tone="brand">
            Shared by {note.owner} · {canEdit ? 'Can edit' : 'View only'}
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-2">
          {canEdit && savedAt && !dirty && <Badge tone="success">Saved {formatRelativeDate(savedAt)}</Badge>}
          {dirty && <Badge tone="warning">Unsaved changes</Badge>}
          {note && isOwner && (
            <Button variant="ghost" onClick={remove} loading={deleting} leadingIcon={<Trash2 className="size-4" />}>
              Delete
            </Button>
          )}
          {canEdit && (
            <Button onClick={save} loading={saving} disabled={!dirty && !!note} leadingIcon={<Save className="size-4" />}>
              {note ? 'Save' : 'Create note'}
            </Button>
          )}
        </div>
      </div>

      {error && <p className="mb-4 rounded-xl bg-rose-100 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card padded={false} className="flex min-h-[28rem] flex-col">
          <RichTextEditor
            className="flex-1"
            initialContent={note?.content ?? ''}
            placeholder={canEdit ? 'Start writing...' : undefined}
            editable={canEdit}
            onChange={setContent}
            onReady={(html) => {
              setContent(html)
              setBaseline((prev) => ({ ...prev, content: html }))
            }}
            header={
              <input
                aria-label="Title"
                placeholder="Untitled note"
                value={title}
                readOnly={!canEdit}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full bg-transparent font-display text-3xl font-semibold tracking-tight text-ink-950 placeholder:text-ink-300 focus:outline-none"
              />
            }
          />
        </Card>

        <aside className="flex flex-col gap-6">
          <AttachmentsPanel
            attachments={attachments.map((attachment) => ({
              ...attachment,
              href: attachmentUrl(attachment.noteId, attachment.id),
            }))}
            onUpload={upload}
            onRemove={canEdit ? removeAttachment : undefined}
            disabled={!noteId || uploading || !canEdit}
            disabledReason={
              !noteId ? 'Save the note first' : !canEdit ? 'View only' : uploading ? 'Uploading…' : undefined
            }
          />
          {isOwner && (
            <SharePanel
              shares={shares}
              onShare={share}
              onRevoke={revokeShare}
              disabled={!noteId || sharing}
              disabledReason={!noteId ? 'Save the note first' : undefined}
              error={shareError}
            />
          )}
        </aside>
      </div>
    </>
  )
}
