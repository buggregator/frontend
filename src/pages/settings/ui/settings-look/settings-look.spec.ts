import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SettingsLook from './settings-look.vue'

describe('SettingsLook', () => {
  beforeEach(() => {
    const items = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value)
    })
    setActivePinia(createPinia())
  })

  const pressed = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findAll('[aria-pressed="true"]').map((b) => b.attributes('data-test'))

  it('offers three looks, the new two marked as a preview', () => {
    const wrapper = mount(SettingsLook)

    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Look')
    const names = wrapper.findAll('button[data-test^="look-"]').map((b) => b.text())
    expect(names).toHaveLength(3)
    expect(names.map((name) => name.includes('Preview'))).toEqual([false, true, true])
    expect(pressed(wrapper)).toEqual(['look-today'])
  })

  it('switches at once, remembers the choice and goes back', async () => {
    const wrapper = mount(SettingsLook)

    await wrapper.get('[data-test="look-b"]').trigger('click')
    expect(pressed(wrapper)).toEqual(['look-b'])
    expect(document.documentElement.dataset.skin).toBe('brand')
    expect(localStorage.getItem('look')).toBe('b')

    await wrapper.get('[data-test="look-today"]').trigger('click')
    expect(pressed(wrapper)).toEqual(['look-today'])
    expect(document.documentElement.dataset.skin).toBe('today')
  })
})
