import type { Meta, StoryObj } from '@storybook/react-vite'
import { SharePanel } from './SharePanel'

const meta = {
  title: 'Organisms/SharePanel',
  component: SharePanel,
  args: {
    shares: [
      { id: '1', recipient: 'bob@example.com', permission: 'read' },
      { id: '2', recipient: 'charlie', permission: 'write' },
    ],
    onShare: () => {},
    onRevoke: () => {},
  },
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SharePanel>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { shares: [] } }
export const WithError: Story = { args: { error: 'No user found with this address.' } }
export const Disabled: Story = { args: { disabled: true, disabledReason: 'Coming soon' } }
