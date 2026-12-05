'use client'

import { buttonClasses, EmptyState, Input, NoteCard, PageHeader } from '@notes/ui'
import { CloudOff, NotebookPen, Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { api, type Note } from '@/lib/api'
import { toPlainText } from '@/lib/note-content'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; notes: Note[]; searching: boolean }

export default function VaultPage() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [query, setQuery] = useState('')
  // Tracks whether the vault is empty, independent of the active search.
  const emptyVault = useRef(false)

  useEffect(() => {
    const handle = setTimeout(() => {
      setState((prev) =>
        prev.status === 'ready' ? { ...prev, searching: true } : prev,
      )
      api
        .listNotes(query)
        .then((notes) => {
          if (!query.trim()) emptyVault.current = notes.length === 0
          setState({ status: 'ready', notes, searching: false })
        })
        .catch((error: Error) => setState({ status: 'error', message: error.message }))
    }, query ? 250 : 0)
    return () => clearTimeout(handle)
  }, [query])

  const newNoteButton = (
    <Link href="/vault/new" className={buttonClasses()}>
      <Plus className="size-4" /> New note
    </Link>
  )

  return (
    <>
      <PageHeader
        eyebrow="Vault"
        title="My notes"
        description="Everything you have written, in one place."
        actions={newNoteButton}
      />

      {(state.status === 'ready' && (!emptyVault.current || query)) && (
        <div className="mb-6 max-w-sm">
          <Input
            name="search"
            placeholder="Search notes..."
            icon={<Search className="size-4" />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      )}

      {state.status === 'loading' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-card bg-white ring-1 ring-ink-100" />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <EmptyState
          icon={<CloudOff className="size-6" />}
          title="Could not load your notes"
          description={state.message}
        />
      )}

      {state.status === 'ready' && emptyVault.current && !query && (
        <EmptyState
          icon={<NotebookPen className="size-6" />}
          title="Your vault is empty"
          description="Create your first note to get started."
          action={newNoteButton}
        />
      )}

      {state.status === 'ready' && !(emptyVault.current && !query) && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {state.notes.map((note) => (
              <NoteCard
                key={note.id}
                title={note.title}
                excerpt={toPlainText(note.content)}
                updatedAt={note.updatedAt}
                href={`/vault/${note.id}`}
                renderLink={({ href, className, children }) => (
                  <Link href={href} className={className}>
                    {children}
                  </Link>
                )}
              />
            ))}
          </div>
          {state.notes.length === 0 && (
            <p className="text-sm text-ink-500">No notes match &ldquo;{query}&rdquo;.</p>
          )}
        </>
      )}
    </>
  )
}
