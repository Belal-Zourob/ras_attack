import type { Meta, StoryObj } from '@storybook/react-vite'
import { NoteCard } from './NoteCard'

const meta = {
  title: 'Molecules/NoteCard',
  component: NoteCard,
  args: {
    title: 'Exam preparation',
    excerpt: 'Chapter 5: OAuth 2.0 authorization code flow with PKCE, token validation and refresh tokens.',
    updatedAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NoteCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithMeta: Story = { args: { attachmentCount: 2, sharedWithCount: 3 } }
export const SharedWithMe: Story = { args: { owner: 'alice' } }
export const Empty: Story = { args: { title: '', excerpt: '' } }
