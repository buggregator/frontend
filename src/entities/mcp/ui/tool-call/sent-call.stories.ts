import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mcpCall, mcpDetail } from '../../mocks'
import SentCall from './sent-call.vue'

export default {
  title: 'Entities/Mcp/SentCall',
  component: SentCall,
  args: { callTo: '/', busy: false, isSaving: false }
} as Meta<typeof SentCall>
type Story = StoryObj<typeof SentCall>

const call = mcpCall({ id: 'mine', source: 'form' })
export const Answered: Story = { args: { detail: mcpDetail(call) } }
export const Running: Story = {
  args: {
    detail: mcpDetail({ ...call, state: 'running', duration_ms: null, bytes_out: null, progress: { done: 3, total: 6, message: 'week 3' } }, {
      progress: [1, 2, 3].map((done) => ({ at_ms: done * 1501, done, total: 6, message: `week ${done}` }))
    })
  }
}
export const Asks: Story = {
  args: {
    detail: mcpDetail({ ...call, state: 'waiting', duration_ms: null, bytes_out: null }, {
      questions: [{
        key: 'confirm', text: 'Refund order 1004?', asked_after_ms: 8, action: null, reply: null,
        schema: { type: 'object', properties: { sure: { type: 'boolean' } }, required: ['sure'] }
      }]
    })
  }
}
