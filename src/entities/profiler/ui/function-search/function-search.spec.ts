import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import FunctionSearch from './function-search.vue'

const find = (part: string) => ['App\\Money::create', 'App\\Money::format'].filter((n) => n.toLowerCase().includes(part)).map((name) => ({ id: name, name, note: '1' }))

describe('FunctionSearch', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const open = async (text: string) => {
    const w = mount(FunctionSearch, { props: { find }, attachTo: document.body })
    await w.get('input').trigger('focusin')
    await w.get('input').setValue(text)
    return w
  }

  it('takes the first with Enter', async () => {
    const w = await open('money')
    await w.get('input').trigger('keydown', { key: 'Enter' })
    expect(w.emitted('select')).toEqual([['App\\Money::create']])
    w.unmount()
  })

  // Safari on a Mac gives a button no focus: the field would lose it to nobody,
  // and the list would close before the click.
  it('keeps the focus in the field while the mouse is pressed on the list', async () => {
    const w = await open('format')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    w.get('button.function-search__item').element.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    await w.get('button.function-search__item').trigger('click')
    expect(w.emitted('select')).toEqual([['App\\Money::format']])
    w.unmount()
  })
})
