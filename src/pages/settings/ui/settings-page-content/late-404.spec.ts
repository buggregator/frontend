import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update'
import SettingsPageContent from './settings-page-content.vue'

describe('a link to #updates on a server without /api/update', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  it.each([false, true])('leads to About; not once the person moved (moved: %s)', async (moved) => {
    const shown: string[] = []
    Element.prototype.scrollIntoView = function () { shown.push(this.id) }
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/settings', component: SettingsPageContent }] })
    await router.push('/settings#updates')
    const wrapper = mount(SettingsPageContent, { global: { plugins: [router] }, attachTo: document.body })
    await nextTick()
    if (moved) document.body.dispatchEvent(new Event('wheel', { bubbles: true }))
    shown.length = 0

    useServerUpdateStore().supported = false
    await nextTick()
    await nextTick()
    expect(shown).toEqual(moved ? [] : ['about'])
    wrapper.unmount()
  })
})
