import type { Meta, StoryObj } from '@storybook/react-vite'
import { Archive, NotebookPen, Share2 } from 'lucide-react'
import { NoteCard } from '../../molecules/NoteCard/NoteCard'
import { PageHeader } from '../../molecules/PageHeader/PageHeader'
import { AppShell } from './AppShell'

const meta = {
  title: 'Organisms/AppShell',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
  args: {
    tag: 'local',
    user: { name: 'Alice Janssens', email: 'alice@example.com' },
    onSignOut: () => {},
    nav: [
      { href: '#vault', label: 'My vault', icon: <NotebookPen className="size-5" />, active: true },
      { href: '#shared', label: 'Shared with me', icon: <Share2 className="size-5" /> },
      { href: '#backup', label: 'Backup', icon: <Archive className="size-5" /> },
    ],
    children: (
      <>
        <PageHeader eyebrow="Vault" title="My notes" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {['Exam preparation', 'Groceries', 'Project ideas'].map((title) => (
            <NoteCard
              key={title}
              title={title}
              excerpt="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
              updatedAt={new Date().toISOString()}
            />
          ))}
        </div>
      </>
    ),
  },
} satisfies Meta<typeof AppShell>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
