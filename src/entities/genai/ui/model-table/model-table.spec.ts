import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { genaiStatsMock } from '../../mocks'
import ModelTable from './model-table.vue'

const { models } = genaiStatsMock
const render = () => mount(ModelTable, { props: { models } })

describe('ModelTable', () => {
  it('shows the four most expensive models, the rest behind a button', async () => {
    const wrapper = render()
    expect(wrapper.findAll('tbody tr')).toHaveLength(4)
    const more = wrapper.get('[data-test="genai-more-models"]')
    expect(more.text()).toBe(`Show ${models.length - 4} more models`)
    await more.trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(models.length)
  })

  it('a model none of whose calls has a price shows a dash', async () => {
    const wrapper = render()
    await wrapper.get('[data-test="genai-more-models"]').trigger('click')
    const llama = wrapper.findAll('tbody tr').find((r) => r.text().includes('llama3.2'))!
    expect(llama.text()).toContain('—')
    expect(llama.text()).not.toContain('$')
  })

  it('tokens: unknown when no call reports them, else how many are not in the sum', () => {
    const tokens = (patch: object) =>
      mount(ModelTable, { props: { models: [{ ...models[0], ...patch }] } })
        .get('[data-test="genai-model-tokens"]').text().replace(/\s+/g, ' ')
    expect(tokens({ calls: 2, untokened_calls: 2, input_tokens: 0, output_tokens: 0 })).toBe('—')
    expect(tokens({ calls: 3, untokened_calls: 1, input_tokens: 10, output_tokens: 5 })).toBe('10 / 5 + 1 not reported')
    expect(tokens({ calls: 3, untokened_calls: 0, input_tokens: 10, output_tokens: 5 })).toBe('10 / 5')
  })

  it('a model is a filter', async () => {
    const wrapper = render()
    await wrapper.get('tbody button').trigger('click')
    expect(wrapper.emitted('pick')).toEqual([[models[0].model]])
  })
})
