import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useSettingsStore } from '@/shared/stores'
import KindCountsRow from './kind-counts-row.vue'

const kindCounts = ref<{ errors: number; traces: number; logs: number } | null>(null)
vi.mock('@/entities/sentry/lib', () => ({ useKindCounts: () => ({ counts: kindCounts }) }))

const render = () => mount(KindCountsRow, { global: { stubs: { RouterLink: RouterLinkStub } } })

// Home's counts row, menu variant A (#9245, design #9236).
describe('KindCountsRow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = ['sentry', 'monolog']
    useSettingsStore().navVariant = 'a'
    kindCounts.value = { errors: 3, traces: 16, logs: 0 }
  })

  it('Errors · Traces · Logs with numbers, each a link', () => {
    const items = render().findAll('[data-test^="kind-count-"]')
    expect(items.map((i) => i.text().replace(/\s+/g, ' '))).toEqual(['3 Errors', '16 Traces', '0 Logs'])
    expect(items[1].findComponent(RouterLinkStub).props('to')).toEqual({ name: 'traces' })
  })

  it('nothing before the counts come', () => {
    kindCounts.value = null
    expect(render().find('[data-test="kind-counts-row"]').exists()).toBe(false)
  })

  it('not in variants B and C', () => {
    useSettingsStore().navVariant = 'b'
    expect(render().find('[data-test="kind-counts-row"]').exists()).toBe(false)
  })
})
