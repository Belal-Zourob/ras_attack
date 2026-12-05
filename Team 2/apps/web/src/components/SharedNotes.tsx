'use client'

import { EmptyState, NoteCard } from '@notes/ui'
import { CloudOff, Share2 } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { api, type SharedNote } from '@/lib/api'
import { toPlainText } from '@/lib/note-content'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; notes: SharedNote[] }

export function SharedNotes() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    api
      .listSharedNotes()
      .then((notes) => setState({ status: 'ready', notes }))
      .catch((error: Error) => setState({ status: 'error', message: error.message }))
  }, [])

  if (state.status === 'loading') {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-card bg-white ring-1 ring-ink-100" />
        ))}
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <EmptyState
        icon={<CloudOff className="size-6" />}
        title="Could not load shared notes"
        description={state.message}
      />
    )
  }

  if (state.notes.length === 0) {
    return (
      <EmptyState
        icon={<Share2 className="size-6" />}
        title="Nothing shared yet"
        description="When someone shares a note with you, you will find it here."
      />
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {state.notes.map((note) => (
        <NoteCard
          key={note.id}
          title={note.title}
          excerpt={toPlainText(note.content)}
          updatedAt={note.updatedAt}
          owner={note.owner}
          href={`/vault/${note.id}`}
          renderLink={({ href, className, children }) => (
            <Link href={href} className={className}>
              {children}
            </Link>
          )}
        />
      ))}
    </div>
  )
}
