import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { isCommandPaletteOpen } from '@/shared/lib/command-palette'
import { isShortcutsOverlayOpen } from '@/shared/lib/use-global-shortcuts'
import { useKeyboardNav } from '@/shared/lib/use-keyboard-nav'
import { RouteName, type EventId } from '@/shared/types'
import ShellOverlays from './shell-overlays.vue'

const press = async (key: string, init: KeyboardEventInit = {}) => {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
  await nextTick()
}

const onDelete = vi.fn()
const setup = async () => {
  const page = { template: '<div/>' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...Object.values(RouteName)
        .filter((name) => ![RouteName.Home, RouteName.EventList].includes(name))
        .map((name) => ({ path: `/${name}`, name, component: page })),
      { path: '/', name: RouteName.Home, component: page },
      { path: '/:type', name: RouteName.EventList, component: page }
    ]
  })
  await router.push('/')
  // A list of events behind the windows, the first one selected.
  const Page = defineComponent({
    components: { ShellOverlays },
    setup: () => {
      useKeyboardNav(ref(['a', 'b'] as EventId[]), { onDelete })
    },
    template: '<ShellOverlays />'
  })
  const wrapper = mount(Page, { global: { plugins: [router] }, attachTo: document.body })
  await press('j')
  return wrapper
}

// The windows are really fetched here: on a busy machine that takes seconds.
describe('ShellOverlays', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status: 404 }))))
    setActivePinia(createPinia())
    onDelete.mockReset()
  })
  afterEach(() => {
    isCommandPaletteOpen.value = false
    isShortcutsOverlayOpen.value = false
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  // #12616: the window was not here yet, «x» deleted the selected event.
  it('puts what is typed right after Ctrl+K into «Go to», not into the list', async () => {
    const wrapper = await setup()
    await press('k', { ctrlKey: true })
    expect(document.querySelector('dialog')).toBeNull()
    for (const key of 'xdebug') await press(key)
    await vi.dynamicImportSettled()
    await flushPromises()

    const input = document.querySelector<HTMLInputElement>('input[role="combobox"]')!
    expect(input.value).toBe('xdebug')
    expect(document.activeElement).toBe(input)
    expect(onDelete).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('does not act on the list while the help is loading', async () => {
    const wrapper = await setup()
    await press('?')
    expect(document.querySelector('dialog')).toBeNull()
    await press('x')
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(document.querySelector('dialog')).not.toBeNull()
    expect(onDelete).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
