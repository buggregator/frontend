import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { buildRun } from '../../lib'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import RunTimeline from './run-timeline.vue'

const calls = genaiCallsMock.filter((c) => c.trace_id === genaiCallMock.trace_id)
const start = Math.min(...calls.map((c) => Date.parse(c.started_at)))
const tool = { id: 's1', name: 'get_order', startedAt: start + 2400, durationMs: 480 }
const render = (tools = [tool]) =>
  mount(RunTimeline, { props: { run: buildRun(calls, tools), selectedId: genaiCallMock.id } })

describe('RunTimeline', () => {
  it('has a row per call and per measured tool, in time order', () => {
    const rows = render().findAll('[data-step]')
    expect(rows).toHaveLength(8)
    expect(rows[1].text()).toContain('get_order')
    expect(rows[1].text()).toContain('480 ms')
  })

  it('marks the call on screen and says which one failed', () => {
    const wrapper = render()
    expect(wrapper.get('[aria-current="true"]').text()).toContain('claude-sonnet-4-5')
    expect(wrapper.text()).toContain('error 529')
  })

  it('explains tools in the legend only when some were measured', () => {
    expect(render().text()).toContain('tool, as measured by the app')
    expect(render([]).text()).not.toContain('tool, as measured by the app')
  })

  it('opens a call', async () => {
    const wrapper = render()
    await wrapper.get('[data-step] button').trigger('click')
    expect((wrapper.emitted('select')![0][0] as { id: string }).id.slice(0, 8)).toBe('c1a5e4b6')
  })
})
