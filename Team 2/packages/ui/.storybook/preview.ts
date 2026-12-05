import type { Preview } from '@storybook/react-vite'
import '../styles/storybook.css'

const preview: Preview = {
  parameters: {
    layout: 'centered',
    backgrounds: {
      options: {
        canvas: { name: 'Canvas', value: '#f6f7fb' },
        white: { name: 'White', value: '#ffffff' },
        ink: { name: 'Ink', value: '#0b1020' },
      },
    },
    controls: {
      matchers: { color: /(background|color)$/i, date: /Date$/i },
    },
  },
  initialGlobals: {
    backgrounds: { value: 'canvas' },
  },
}

export default preview
