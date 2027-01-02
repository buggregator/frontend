import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Tabs from './tab-bar.vue'

// A track of 300 px with four tabs of 100 px: jsdom has no layout of its own.
const PROPS = ['offsetLeft', 'offsetWidth', 'clientWidth', 'scrollWidth'] as const
const proto = HTMLElement.prototype as unknown as Record<string, unknown>
let tabWidth = 100
const scrollTo = vi.fn()

beforeEach(() => {
  tabWidth = 100
  scrollTo.mockClear()
  proto.scrollTo = scrollTo
  PROPS.forEach((prop) =>
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('ui-tabs__track')) return { offsetLeft: 0, offsetWidth: 300, clientWidth: 300, scrollWidth: 4 * tabWidth }[prop]
        const at = [...(this.parentElement?.children ?? [])].indexOf(this)
        return { offsetLeft: at * tabWidth, offsetWidth: tabWidth, clientWidth: tabWidth, scrollWidth: tabWidth }[prop]
      }
    })
  )
})
afterEach(() => {
  ;[...PROPS, 'scrollTo'].forEach((prop) => delete proto[prop])
  document.body.innerHTML = ''
})

const settle = () => new Promise((r) => setTimeout(r))
const tabs = (count: number) => ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id, count: id === 'a' ? count : null }))
const open = async (current: string, scrolled: number) => {
  const bar = mount(Tabs, { props: { tabs: tabs(1), current, label: 'Pages' }, attachTo: document.body })
  await settle()
  bar.get<HTMLElement>('.ui-tabs__track').element.scrollLeft = scrolled
  scrollTo.mockClear()
  return bar
}

it('a number changes: a row that a person scrolled away stays there', async () => {
  const bar = await open('a', 100)
  await bar.setProps({ tabs: tabs(2) })
  await settle()
  expect(scrollTo).not.toHaveBeenCalled()
  bar.unmount()
})

it('a number that pushes the open tab out of sight brings it back', async () => {
  const bar = await open('c', 0)
  const change = bar.setProps({ tabs: tabs(2) })
  // Drawn with the number the tabs are wider.
  queueMicrotask(() => (tabWidth = 110))
  await change
  await settle()
  expect(scrollTo).toHaveBeenCalled()
  bar.unmount()
})
