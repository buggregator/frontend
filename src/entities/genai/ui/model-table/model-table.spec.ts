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

  it('a model is a filter', async () => {
    const wrapper = render()
    await wrapper.get('tbody button').trigger('click')
    expect(wrapper.emitted('pick')).toEqual([[models[0].model]])
  })
})
