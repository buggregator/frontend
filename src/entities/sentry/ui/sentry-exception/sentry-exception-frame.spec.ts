import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SentryExceptionFrame from './sentry-exception-frame.vue'

const frame = {
  filename: '/app/src/Cart.php',
  function: 'total',
  lineno: 12,
  pre_context: ['$a = 1;'],
  context_line: 'return $a;',
  post_context: ['}'],
}

// Audit 5.10: a frame opened only by a click on a div.
describe('SentryExceptionFrame: keyboard', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  it('opens and closes the code with a button that says its state', async () => {
    const wrapper = mount(SentryExceptionFrame, { props: { frame, isOpen: false } as never })
    const toggle = wrapper.get('button.frame__toggle')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.attributes('aria-label')).toBe('Show code of Cart.php at line 12')
    expect(wrapper.find('.frame__body').exists()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.frame__body').exists()).toBe(true)
    expect(toggle.attributes('aria-controls')).toBe(wrapper.get('.frame__body').attributes('id'))

    await toggle.trigger('click')
    expect(wrapper.find('.frame__body').exists()).toBe(false)
  })

  it('has no toggle when there is no code to show', () => {
    const wrapper = mount(SentryExceptionFrame, { props: { frame: { filename: 'a.php', lineno: 1 }, isOpen: false } as never })
    expect(wrapper.find('button.frame__toggle').exists()).toBe(false)
  })
})

describe('SentryExceptionFrame: code', () => {
  const open = (over: object) =>
    mount(SentryExceptionFrame, { props: { frame: { ...frame, ...over }, isOpen: true } as never, attachTo: document.body })
  const numbers = (w: ReturnType<typeof open>) => w.findAll('.code-lines__number').map((n) => n.text())

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  it('highlights in the language of the file, with the line numbers around the active one', async () => {
    const w = open({})
    expect(numbers(w)).toEqual(['11', '12', '13'])
    expect(w.get('.code-lines__line--active').text()).toBe('12return $a;')
    await vi.waitFor(() => expect(w.find('.hljs-keyword').text()).toBe('return'))
    w.unmount()
  })

  it('without the line itself the lines after it keep their numbers', () => {
    const w = open({ context_line: undefined })
    expect(numbers(w)).toEqual(['11', '13'])
    expect(w.find('.code-lines__line--active').exists()).toBe(false)
    w.unmount()
  })

  it('shows the value of a variable under the pointer', async () => {
    const w = open({ vars: { a: 15 } })
    await w.get('.code-lines__line--active .code-mark').trigger('mouseover')
    expect(document.querySelector('.frame-tooltip')?.textContent).toBe('15')
    w.unmount()
  })
})
