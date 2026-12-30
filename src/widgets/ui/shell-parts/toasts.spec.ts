import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { showOffer, showToast, showWhile } from '@/shared/lib/toast'
import ShellOverlays from './shell-overlays.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
})

// #12641: «Copied» took the place of «Undo».
it('a plain notice stands under the «Undo» line, whose button and Ctrl+Z work', async () => {
  const wrapper = mount(ShellOverlays, { attachTo: document.body })
  const offer = (id: number) => ({ id, message: `line ${id}`, label: 'Undo', run: vi.fn() })
  const [first, second] = [offer(1), offer(2)]
  showOffer(first, 5000)
  showOffer(second, 5000)
  showToast('Copied')
  await nextTick()
  const lines = () => [...document.querySelectorAll('[role="status"] > div')].map((e) => e.textContent!.trim())
  expect(lines()).toEqual(['line 1 Undo', 'line 2 Undo', 'Copied'])

  document.querySelector<HTMLElement>('[data-test="toast-action"]')!.click()
  await nextTick()
  expect(first.run).toHaveBeenCalledOnce()
  expect(lines()).toEqual(['line 2 Undo', 'Copied'])

  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
  await nextTick()
  expect(second.run).toHaveBeenCalledOnce()
  expect(lines()).toEqual(['Copied'])
  wrapper.unmount()
})

it('what the server still does stands until it is done', async () => {
  const wrapper = mount(ShellOverlays, { attachTo: document.body })
  showWhile('Clearing the events on the server…', new Promise((resolve) => setTimeout(resolve, 20_000)))
  const line = () => document.querySelector('[role="status"] [data-test="toast-wait"]')?.textContent?.trim()
  await vi.advanceTimersByTimeAsync(19_000)
  expect(line()).toBe('Clearing the events on the server…')
  await vi.advanceTimersByTimeAsync(1000)
  expect(line()).toBeUndefined()
  wrapper.unmount()
})
