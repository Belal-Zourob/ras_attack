import type { Meta, StoryObj } from '@storybook/react-vite'
import { Plus } from 'lucide-react'
import { Button } from '../../atoms/Button/Button'
import { PageHeader } from './PageHeader'

const meta = {
  title: 'Molecules/PageHeader',
  component: PageHeader,
  parameters: { layout: 'padded' },
  args: {
    eyebrow: 'Vault',
    title: 'My notes',
    description: 'Everything you have written, in one place.',
    actions: <Button leadingIcon={<Plus className="size-4" />}>New note</Button>,
  },
} satisfies Meta<typeof PageHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const TitleOnly: Story = { args: { eyebrow: undefined, description: undefined, actions: undefined } }
