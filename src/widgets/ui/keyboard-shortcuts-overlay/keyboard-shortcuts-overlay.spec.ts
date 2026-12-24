import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SHORTCUTS, capsOf } from '@/shared/lib/shortcuts'
import { useSettingsStore } from '@/shared/stores'
import KeyboardShortcutsOverlay from './keyboard-shortcuts-overlay.vue'

// Audit 5.9: the overlay was not a dialog, focus stayed behind it, «×» had no name.
describe('KeyboardShortcutsOverlay', () => {
  beforeEach(() => {
    const items = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, String(value)),
      removeItem: (key: string) => void items.delete(key),
      clear: () => items.clear(),
    })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      if (!this.open) return
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
    setActivePinia(createPinia())
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('is a named modal dialog that takes focus and gives it back', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()

    const wrapper = mount(KeyboardShortcutsOverlay, { attachTo: document.body })
    const dialog = document.querySelector('dialog') as HTMLDialogElement
    await wrapper.vm.$nextTick()
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const title = document.getElementById(dialog.getAttribute('aria-labelledby')!)
    expect(title?.textContent?.trim()).toBe('Keyboard shortcuts')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close')

    // What the browser does on Escape.
    dialog.close()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
  })

  it('gives the focus back when «?» takes it away', () => {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    mount(KeyboardShortcutsOverlay, { attachTo: document.body }).unmount()
    expect(document.activeElement).toBe(opener)
  })

  it('lists every shortcut of the registry with its keys', () => {
    const wrapper = mount(KeyboardShortcutsOverlay, { attachTo: document.body })
    const rows = [...document.querySelectorAll('.shortcuts-row')].map((row) => ({
      keys: [...row.querySelectorAll('kbd')].map((k) => k.textContent?.trim()),
      label: row.querySelector('.shortcuts-row__desc')?.textContent?.trim(),
    }))

    for (const s of SHORTCUTS) {
      expect(rows).toContainEqual({ keys: capsOf(s), label: s.label })
    }
    expect(rows).toHaveLength(SHORTCUTS.length)
    wrapper.unmount()
  })

  it('says shortcuts work outside text fields', () => {
    const wrapper = mount(KeyboardShortcutsOverlay, { attachTo: document.body })
    expect(document.body.textContent).toContain('Most shortcuts work when the cursor is not in a text field')
    wrapper.unmount()
  })

  it.each([
    ['Single-key shortcuts', 'isSingleKeyShortcutsEnabled', true],
    ['Show key hints', 'isKeyHintsEnabled', false],
  ] as const)('the «%s» switch in the footer flips the setting', async (name, flag, initial) => {
    const wrapper = mount(KeyboardShortcutsOverlay, { attachTo: document.body })
    const store = useSettingsStore()
    const toggle = [...document.querySelectorAll<HTMLInputElement>('[role="switch"]')].find(
      (s) => s.labels![0].textContent === name
    )!

    expect(store[flag]).toBe(initial)
    expect(toggle.checked).toBe(initial)

    toggle.click()
    await wrapper.vm.$nextTick()

    expect(store[flag]).toBe(!initial)
    expect(toggle.checked).toBe(!initial)
    wrapper.unmount()
  })
})
