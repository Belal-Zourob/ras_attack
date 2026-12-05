import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar } from './Avatar'

const meta = {
  title: 'Atoms/Avatar',
  component: Avatar,
  args: { name: 'Alice Janssens' },
} satisfies Meta<typeof Avatar>

export default meta
type Story = StoryObj<typeof meta>

export const Medium: Story = {}
export const Small: Story = { args: { size: 'sm', name: 'bob@example.com' } }
export const Large: Story = { args: { size: 'lg', name: 'Charlie Peeters' } }
