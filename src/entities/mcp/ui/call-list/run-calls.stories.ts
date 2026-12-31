import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mcpRunsMock } from '../../mocks'
import RunCalls from './run-calls.vue'

export default {
  title: 'Entities/Mcp/RunCalls',
  component: RunCalls,
  decorators: [() => ({ template: '<div style="width: 340px; background: var(--page); color: var(--text)"><story /></div>' })]
} as Meta<typeof RunCalls>

const linkTo = (call: string) => ({ query: { call } })

export const Default: StoryObj<typeof RunCalls> = { args: { run: mcpRunsMock[3], openId: 'call-PAID', linkTo } }
export const ByTrace: StoryObj<typeof RunCalls> = { args: { run: mcpRunsMock[1], openId: '', linkTo } }
export const MoreCalls: StoryObj<typeof RunCalls> = {
  args: { run: { ...mcpRunsMock[2], calls_total: 60, calls_more: 57 }, openId: '', linkTo }
}
