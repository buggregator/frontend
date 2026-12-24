import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import SentryException from './sentry-exception.vue'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  setActivePinia(createPinia())
})

it('unfolded frames of libraries take the focus of their button', async () => {
  const frame = (filename: string, in_app: boolean) => ({ filename, in_app, lineno: 1, context_line: 'x' })
  // Oldest first, as the protocol sends them.
  const frames = [frame('index.php', true), frame('Router.php', false), frame('Kernel.php', false), frame('Cart.php', true)]
  const w = mount(SentryException, {
    props: { exception: { type: 'E', value: 'x', stacktrace: { frames } } } as never,
    attachTo: document.body
  })
  expect(w.text()).not.toContain('Kernel.php')
  await w.get('.exception__library').trigger('click')
  await flushPromises()
  expect(w.text()).toContain('Router.php')
  expect(document.activeElement?.closest('[data-frame]')?.textContent).toContain('Kernel.php')
  w.unmount()
})
