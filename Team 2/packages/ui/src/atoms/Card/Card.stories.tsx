import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '../Badge/Badge'
import { Card, CardHeader } from './Card'

const meta = {
  title: 'Atoms/Card',
  component: Card,
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    children: (
      <>
        <CardHeader
          title="Attachments"
          description="Files linked to this note."
          action={<Badge tone="warning">Soon</Badge>}
        />
        <p className="text-sm text-ink-700">Card body content.</p>
      </>
    ),
  },
}
