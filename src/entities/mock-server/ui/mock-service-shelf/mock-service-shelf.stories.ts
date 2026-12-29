import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { openaiMock, stripeMock } from '../../mocks'
import MockServiceShelf from './mock-service-shelf.vue'

export default {
  title: 'Entities/MockServer/MockServiceShelf',
  component: MockServiceShelf,
  args: { services: [stripeMock, openaiMock], sizes: new Map([['openai', 6]]), step: { kind: 'idle' } }
} as Meta<typeof MockServiceShelf>

type Story = StoryObj<typeof MockServiceShelf>
export const Default: Story = {}
export const Loading: Story = { args: { step: { kind: 'loading', service: stripeMock } } }
export const Offline: Story = {
  args: { step: { kind: 'failed', service: stripeMock, failure: { kind: 'offline', message: '' } } }
}
export const Silent: Story = {
  args: { step: { kind: 'failed', service: stripeMock, failure: { kind: 'silent', message: '' } } }
}
