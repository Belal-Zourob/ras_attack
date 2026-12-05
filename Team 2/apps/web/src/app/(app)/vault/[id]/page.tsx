'use client'

import { buttonClasses, EmptyState, Spinner } from '@notes/ui'
import { FileQuestion } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { NoteEditor } from '@/components/NoteEditor'
import { api, type NoteDetail } from '@/lib/api'

export default function NotePage() {
  const { id } = useParams<{ id: string }>()
  const [note, setNote] = useState<NoteDetail | null>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    api
      .getNote(id)
      .then(setNote)
      .catch((e: Error) => {
        setNote(null)
        setError(e.message)
      })
  }, [id])

  if (note === undefined) {
    return (
      <div className="flex justify-center py-24 text-brand-600">
        <Spinner />
      </div>
    )
  }

  if (note === null) {
    return (
      <EmptyState
        icon={<FileQuestion className="size-6" />}
        title="Note not found"
        description={error}
        action={
          <Link href="/vault" className={buttonClasses({ variant: 'secondary' })}>
            Back to vault
          </Link>
        }
      />
    )
  }

  return <NoteEditor key={note.id} note={note} />
}
