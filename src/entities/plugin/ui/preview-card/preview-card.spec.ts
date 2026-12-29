import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { normalizePluginEvent } from '../../lib'
import { pluginCardMock } from '../../mocks'
import PreviewCard from './preview-card.vue'

describe('plugin card in the feed', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('the title, the text and the first values', () => {
    const w = mount(PreviewCard, {
      props: { event: normalizePluginEvent(pluginCardMock) },
      global: { stubs: { RouterLink: RouterLinkStub } }
    })
    expect(w.get('h2').text()).toBe('charge.failed')
    expect(w.text()).toContain('Your card was declined.')
    expect(w.get('.pc-footer').text()).toMatch(/plugin stripe.*Amount 2000/)
  })
})
