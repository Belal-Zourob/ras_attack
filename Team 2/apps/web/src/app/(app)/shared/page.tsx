import { PageHeader } from '@notes/ui'
import { SharedNotes } from '@/components/SharedNotes'

export const metadata = { title: 'Shared with me' }

export default function SharedPage() {
  return (
    <>
      <PageHeader
        eyebrow="Sharing"
        title="Shared with me"
        description="Notes other users have shared with you appear here."
      />
      <SharedNotes />
    </>
  )
}
