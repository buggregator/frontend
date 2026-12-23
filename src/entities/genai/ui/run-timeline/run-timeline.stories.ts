import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { buildRun } from '../../lib'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import RunTimeline from './run-timeline.vue'

const calls = genaiCallsMock.filter((c) => c.trace_id === genaiCallMock.trace_id)
const start = Math.min(...calls.map((c) => Date.parse(c.started_at)))

export default {
  title: 'Entities/GenAI/RunTimeline',
  component: RunTimeline
} as Meta<typeof RunTimeline>

export const Default: StoryObj<typeof RunTimeline> = {
  args: {
    run: buildRun(calls, [{ id: 's1', name: 'get_order', startedAt: start + 2320, durationMs: 460 }]),
    selectedId: genaiCallMock.id
  }
}

export const NoToolSpans: StoryObj<typeof RunTimeline> = {
  args: { run: buildRun(calls, []) }
}
