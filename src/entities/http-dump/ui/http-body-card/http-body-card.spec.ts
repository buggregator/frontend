import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import HttpBodyCard from './http-body-card.vue'

const card = (body: string, language: string) => mount(HttpBodyCard, { props: { body, language } })
const pick = (w: ReturnType<typeof card>, name: string) =>
  w.findAll('[role="group"] button').find((b) => b.text() === name)!.trigger('click')

describe('HttpBodyCard', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('JSON opens as a tree; Pretty formats it, Raw leaves it as sent', async () => {
    const w = card('{"a":{"b":1}}', 'json')
    expect(w.find('.json-tree-view').exists()).toBe(true)
    await pick(w, 'Pretty')
    expect(w.get('code').text()).toBe('{\n  "a": {\n    "b": 1\n  }\n}')
    await pick(w, 'Raw')
    expect(w.get('code').text()).toBe('{"a":{"b":1}}')
  })

  it('a page is shown in a frame without rights, its source as code', async () => {
    const w = card('<h1>Hi</h1>', 'html')
    expect(w.get('iframe').attributes('sandbox')).toBe('')
    await pick(w, 'Source')
    expect(w.find('iframe').exists()).toBe(false)
    expect(w.get('code').text()).toBe('<h1>Hi</h1>')
  })

  it('another body has one view', () => {
    const w = card('OK', 'plaintext')
    expect(w.find('[role="group"]').exists()).toBe(false)
    expect(w.get('code').text()).toBe('OK')
  })
})
