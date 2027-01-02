import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { askedCall, cancelledCall, failedCall, goodCall, longCall, mcpDetail, mcpDetailMock, runningCall, unknownToolCall } from '../../mocks'
import CallDetail from './call-detail.vue'

export default {
  title: 'Entities/Mcp/CallDetail',
  component: CallDetail,
  decorators: [() => ({ template: '<div style="padding: 16px; background: var(--page); color: var(--text)"><story /></div>' })]
} as Meta<typeof CallDetail>

type Story = StoryObj<typeof CallDetail>
const of = (id: string): Story => ({ args: { detail: mcpDetailMock(id)!, linkTo: (call) => ({ query: { call } }) } })

export const Default = of(goodCall.id)
export const ToolError = of(failedCall.id)
export const ProtocolError = of(unknownToolCall.id)
export const Running = of(runningCall.id)
export const AskedAPerson = of(askedCall.id)
export const Cancelled = of(cancelledCall.id)
export const LongAnswer = of(longCall.id)
export const ContentsNotKept: Story = {
  args: { detail: mcpDetail({ ...goodCall, content: false, args_start: null, answer_start: null }), linkTo: () => ({}) }
}
