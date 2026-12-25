import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { toastMessage } from '../toast'
import { lazyWindow, useTypedKeys } from './lazy-window'

const Win = defineComponent({
  props: { name: { type: String, required: true } },
  emits: ['close'],
  setup: () => ({ query: ref(useTypedKeys()) }),
  template: '<div data-test="win">{{ name }}:{{ query }}</div>'
})

const press = (key: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  document.body.dispatchEvent(e)
  return e
}

// A page with keys of its own behind the window, and a window whose code comes
// when the test says so.
const setup = async () => {
  let arrive!: (c: typeof Win) => void
  let fail!: (e: Error) => void
  const load = vi.fn(
    () => new Promise<typeof Win>((resolve, reject) => { arrive = resolve; fail = reject })
  )
  const page = vi.fn()
  document.addEventListener('keydown', page)
  const wrapper = mount(
    defineComponent({
      components: { LazyWin: lazyWindow(load) },
      setup: () => ({ open: ref(false) }),
      template: '<LazyWin v-if="open" name="Go to" @close="open = false" />'
    }),
    { attachTo: document.body }
  )
  const vm = wrapper.vm as unknown as { open: boolean }
  vm.open = true
  await nextTick()
  const win = () => wrapper.find('[data-test="win"]')
  const done = () => {
    document.removeEventListener('keydown', page)
    wrapper.unmount()
  }
  return { vm, load, page, win, done, arrive: () => arrive(Win), fail: () => fail(new Error('offline')) }
}

describe('lazyWindow', () => {
  afterEach(() => { toastMessage.value = '' })

  // #12616: Ctrl+K and «xdebug» at once deleted the selected event with «x».
  it('keeps the keys from the page while it loads and hands the text to the window', async () => {
    const { page, win, arrive, done } = await setup()
    for (const key of ['x', 'd', 'q', 'Backspace', 'e', 'Tab', 'Enter', 'ArrowDown']) {
      expect(press(key).defaultPrevented).toBe(true)
    }
    expect(page).not.toHaveBeenCalled()

    arrive()
    await flushPromises()
    expect(win().text()).toBe('Go to:xde')

    press('x')
    expect(page).toHaveBeenCalledTimes(1)
    done()
  })

  it('leaves keys with Ctrl, Alt or Cmd alone, but not a character typed with AltGr', async () => {
    const { page, win, arrive, done } = await setup()
    press('k', { ctrlKey: true })
    press('k', { metaKey: true })
    press('d', { altKey: true })
    expect(page).toHaveBeenCalledTimes(3)
    press('@', { ctrlKey: true, altKey: true, modifierAltGraph: true })
    arrive()
    await flushPromises()
    expect(win().text()).toBe('Go to:@')
    done()
  })

  it('is given up with Esc, and the page has its keys back', async () => {
    const { vm, page, win, arrive, done } = await setup()
    press('x')
    press('Escape')
    await nextTick()
    expect(vm.open).toBe(false)
    expect(page).not.toHaveBeenCalled()
    press('j')
    expect(page).toHaveBeenCalledTimes(1)

    arrive()
    await flushPromises()
    expect(win().exists()).toBe(false)
    done()
  })

  it('opens at once the second time, without the old text', async () => {
    const { vm, load, win, arrive, done } = await setup()
    press('x')
    arrive()
    await flushPromises()
    vm.open = false
    await nextTick()
    vm.open = true
    await nextTick()
    expect(win().text()).toBe('Go to:')
    expect(load).toHaveBeenCalledTimes(1)
    done()
  })

  it('says so when it could not load, and asks again next time', async () => {
    const { vm, load, fail, done } = await setup()
    fail()
    await flushPromises()
    expect(vm.open).toBe(false)
    expect(toastMessage.value).toMatch(/Could not open/)
    vm.open = true
    await nextTick()
    expect(load).toHaveBeenCalledTimes(2)
    done()
  })

  // Review of #538: a chunk that is gone answers in 20 ms, the word goes on.
  it('after a failure the page has its keys back once the typing pauses, or with Esc', async () => {
    vi.useFakeTimers()
    const { vm, page, fail, done } = await setup()
    press('x')
    fail()
    await vi.advanceTimersByTimeAsync(0)
    press('x')
    await vi.advanceTimersByTimeAsync(900)
    press('d')
    await vi.advanceTimersByTimeAsync(900)
    press('x')
    expect(page).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    press('j')
    expect(page).toHaveBeenCalledTimes(1)

    vm.open = true
    await nextTick()
    fail()
    await vi.advanceTimersByTimeAsync(0)
    press('Escape')
    press('j')
    expect(page).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
    done()
  })

  it('a click elsewhere gives it up, a click on what opened it does not', async () => {
    const button = document.body.appendChild(document.createElement('button'))
    button.focus()
    const { vm, page, done } = await setup()
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(vm.open).toBe(true)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(vm.open).toBe(false)
    press('j')
    expect(page).toHaveBeenCalledTimes(1)
    button.remove()
    done()
  })

  // Review of #538: Ctrl+K from the search, a click back into it.
  it('a click into the text field that had the focus gives it up', async () => {
    const input = document.body.appendChild(document.createElement('input'))
    input.focus()
    const { vm, done } = await setup()
    input.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(vm.open).toBe(false)
    input.remove()
    done()
  })

  it('the window asked for last is the one that opens and gets the text', async () => {
    const first = await setup()
    const second = await setup()
    await nextTick()
    expect(first.vm.open).toBe(false)
    press('m')
    second.arrive()
    await flushPromises()
    expect(second.win().text()).toBe('Go to:m')
    first.done()
    second.done()
  })

  it('leaves F5 to the browser', async () => {
    const { done } = await setup()
    expect(press('F5').defaultPrevented).toBe(false)
    done()
  })
})
