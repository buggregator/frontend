import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import { normalizeInspectorEvent } from '../../lib/use-inspector/normalize-inspector-event'
import inspectorMock from '../../mocks/inspector.json'
import type { Inspector } from '../../types'
import PreviewCard from './preview-card.vue'

const card = (change: (payload: Inspector) => void = () => {}) => {
  const event = structuredClone(inspectorMock) as unknown as ServerEvent<Inspector>
  change(event.payload)
  return mount(PreviewCard, {
    props: { event: normalizeInspectorEvent(event) },
    global: { stubs: { PreviewCard: { props: ['title', 'subtitle'], template: '<div>{{ title }}|{{ subtitle }}|<slot /></div>' } } }
  }).text()
}

describe('Inspector list card', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('says what ran, how long, and its queries', () => {
    const text = card()
    expect(text).toContain('GET /inspector|')
    expect(text).toContain('Duration 107 ms')
    expect(text).toContain('Peak memory 7.5 MB')
    expect(text).toMatch(/Queries \d+, /)
    expect(text).toContain('PRAGMA writable_schema = 1;')
  })

  it('says what went wrong', () => {
    expect(card((p) => (p as object[]).push({ model: 'error', message: 'Out of memory' }))).toContain('|Out of memory|')
  })
})
