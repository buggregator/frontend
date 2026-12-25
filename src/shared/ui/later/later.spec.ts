import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { later } from './later'

describe('a part of the page that loads later', () => {
  it('says that it did not arrive, and «Try again» brings it with its props and slots', async () => {
    const Part = { props: ['name'], template: '<p class="part">{{ name }} <slot /></p>' }
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ default: Part })
    const Lazy = later(load, { template: '<i class="wait" />' }, 'Could not load the list')
    const w = mount({ render: () => h(Lazy, { name: 'list' } as never, () => 'rows') })
    expect(w.find('.wait').exists()).toBe(true)
    await flushPromises()
    expect(w.get('[role=alert]').text()).toContain('Could not load the list')
    await w.get('button').trigger('click')
    await flushPromises()
    expect(w.get('.part').text()).toBe('list rows')
    // The next page has it at once.
    expect(mount(Lazy, { attrs: { name: 'other' } }).get('.part').text()).toBe('other')
    expect(load).toHaveBeenCalledTimes(2)
  })
})

it.each([
  ['no sheet', null],
  // As Chrome leaves it.
  ['a sheet that cannot be read', { get cssRules() { throw new DOMException('no access', 'SecurityError') } }]
])('«Try again» asks anew for a stylesheet that failed (%s), and waits for it', async (_, sheet) => {
  const dead = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/part.css' })
  Object.defineProperty(dead, 'sheet', { value: sheet })
  document.head.append(dead)
  const load = vi.fn().mockRejectedValueOnce(new Error('css')).mockResolvedValue({ default: { template: '<p class="part" />' } })
  const w = mount(later(load, { template: '<i />' }, 'Could not load the list'))
  await flushPromises()
  await w.get('button').trigger('click')
  const link = document.querySelector<HTMLLinkElement>('link[href="/part.css"]')!
  expect(link).not.toBe(dead)
  expect(load).toHaveBeenCalledTimes(1)
  link.onload!(new Event('load'))
  await flushPromises()
  expect(w.find('.part').exists()).toBe(true)
  link.remove()
})
