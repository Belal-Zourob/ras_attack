import type { Meta, StoryObj } from '@storybook/react-vite'
import { AttachmentsPanel } from './AttachmentsPanel'

const meta = {
  title: 'Organisms/AttachmentsPanel',
  component: AttachmentsPanel,
  args: {
    attachments: [
      { id: '1', filename: 'whiteboard.png', size: 482_113, mimeType: 'image/png' },
      { id: '2', filename: 'lecture-5-oauth.pdf', size: 2_310_442, mimeType: 'application/pdf' },
    ],
    onUpload: () => {},
    onRemove: () => {},
  },
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AttachmentsPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { attachments: [] } }
export const Disabled: Story = { args: { disabled: true, disabledReason: 'Coming soon' } }
