import type { Meta, StoryObj } from '@storybook/react-vite'
import { NotebookPen, Plus } from 'lucide-react'
import { Button } from '../../atoms/Button/Button'
import { EmptyState } from './EmptyState'

const meta = {
  title: 'Molecules/EmptyState',
  component: EmptyState,
  args: {
    icon: <NotebookPen className="size-6" />,
    title: 'Your vault is empty',
    description: 'Create your first note to get started.',
    action: <Button leadingIcon={<Plus className="size-4" />}>New note</Button>,
  },
  decorators: [
    (Story) => (
      <div className="w-[36rem]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof EmptyState>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithoutAction: Story = { args: { action: undefined } }
