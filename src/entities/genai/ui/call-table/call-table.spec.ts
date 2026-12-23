import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { genaiCallsMock } from '../../mocks'
import CallTable from './call-table.vue'

const render = (props: object = {}) => mount(CallTable, { props: { calls: genaiCallsMock, ...props } })
const row = (wrapper: ReturnType<typeof render>, id: string) => wrapper.get(`[data-call-id^="${id}"]`)

describe('CallTable', () => {
  it('shows a call: model, prompt, answer, tokens, cost, times, result', () => {
    const text = row(render(), 'a5e9c8f0').text()
    for (const part of ['claude-sonnet-4-5', 'anthropic · stream', '3,810', '412', '3,290 cached', '≈$0.0087', '6.42 s', '520 ms', 'tool_use']) {
      expect(text).toContain(part)
    }
  })

  it('a failed call says error and its text; unknown numbers are dashes, not zeros', () => {
    const failed = row(render(), 'f4d8b7e9')
    expect(failed.text()).toContain('error 529')
    expect(failed.text()).toContain('overloaded_error: Overloaded')
    expect(failed.text()).toContain('price unknown')
    expect(failed.text()).not.toMatch(/\$0(\D|$)/)
  })

  it('a call recorded without its messages says so', () => {
    expect(row(render(), '6e8a9b0c').text()).toContain('prompt not recorded')
  })

  it('opens a call by its button and by a click on the row', async () => {
    const wrapper = render()
    await row(wrapper, 'a5e9c8f0').get('button').trigger('click')
    await row(wrapper, 'f4d8b7e9').trigger('click')
    expect(wrapper.emitted('select')?.map(([c]) => (c as { id: string }).id.slice(0, 8))).toEqual(['a5e9c8f0', 'f4d8b7e9'])
  })

  it('marks the selected call, the new ones and those outside the run', () => {
    const [first, second, third] = genaiCallsMock
    const wrapper = render({ selectedId: first.id, newIds: [second.id], runIds: [first.id, second.id] })
    expect(row(wrapper, first.id).attributes('aria-current')).toBe('true')
    expect(row(wrapper, second.id).text()).toContain('new')
    expect(row(wrapper, third.id).classes()).toContain('call-table__row--dim')
    expect(row(wrapper, first.id).classes()).not.toContain('call-table__row--dim')
  })

  it('beside the panel it keeps time, model, prompt and cost; on a phone the numbers go under the prompt', () => {
    expect(render({ layout: 'narrow' }).findAll('th').map((h) => h.text())).toEqual(['Time', 'Model · result', 'Prompt / answer', 'Cost'])
    const phone = render({ layout: 'phone' })
    expect(phone.findAll('th').map((h) => h.text())).toEqual(['Time', 'Call', 'Cost'])
    expect(row(phone, 'a5e9c8f0').text()).toContain('3,810 / 412 tok · 6.42 s · 1st 520 ms')
  })
})
