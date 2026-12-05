import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowRight, Plus } from 'lucide-react'
import { Button } from './Button'

const meta = {
  title: 'Atoms/Button',
  component: Button,
  args: { children: 'Create note' },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = { args: { leadingIcon: <Plus className="size-4" /> } }
export const Secondary: Story = { args: { variant: 'secondary' } }
export const Ghost: Story = { args: { variant: 'ghost' } }
export const Danger: Story = { args: { variant: 'danger', children: 'Delete note' } }
export const Loading: Story = { args: { loading: true, children: 'Saving' } }
export const Large: Story = {
  args: { size: 'lg', children: 'Sign in', trailingIcon: <ArrowRight className="size-4" /> },
}
