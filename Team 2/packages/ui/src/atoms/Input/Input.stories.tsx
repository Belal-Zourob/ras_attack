import type { Meta, StoryObj } from '@storybook/react-vite'
import { Search } from 'lucide-react'
import { Input } from './Input'

const meta = {
  title: 'Atoms/Input',
  component: Input,
  args: { placeholder: 'bob@example.com', label: 'Share with' },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithHint: Story = { args: { hint: 'The user must have an account.' } }
export const WithError: Story = { args: { error: 'No user found with this address.' } }
export const WithIcon: Story = {
  args: { label: undefined, placeholder: 'Search notes...', icon: <Search className="size-4" /> },
}
