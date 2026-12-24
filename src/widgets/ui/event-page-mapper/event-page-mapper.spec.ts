import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { sentrySpiralMock } from '@/entities/sentry/mocks'
import { RouteName, type ServerEvent } from '@/shared/types'
import EventPageMapper from './event-page-mapper.vue'

const tied = { time: '', offset_ms: 3, kind: 'mail', id: 'm1', title: 'Welcome', type: 'smtp', matched_by: 'trace' }
const near = { ...tied, kind: 'dump', id: 'd1', title: 'cart', type: 'var-dump', matched_by: 'time' }
const related = vi.fn()

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    ...[RouteName.SentryTraceDetail, RouteName.Logs].map((name) => ({ path: `/${name}/:traceId?`, name, component: {} })),
    { path: '/:type/:id', name: RouteName.EventPage, component: {} },
    { path: '/:rest(.*)*', component: {} }
  ]
})
const open = async (event: ServerEvent<unknown>) => {
  const w = mount(EventPageMapper, { props: { event }, global: { plugins: [router] } })
  await flushPromises()
  return w
}
const titles = (w: Awaited<ReturnType<typeof open>>) =>
  w.findAll('aside .section-card__title').map((t) => t.text())

describe('EventPageMapper: the same request', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    setActivePinia(createPinia())
    related.mockReset()
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      String(url).includes('/api/related') ? related() : new Response('{}', { status: 404 })))
  })
  afterEach(() => vi.unstubAllGlobals())

  const found = () => new Response(JSON.stringify({ items: [tied], nearby: [near], counts: {}, truncated: false }))

  it('stands in the side column of an error, above Where; what is a guess is apart', async () => {
    related.mockImplementation(found)
    const w = await open(sentrySpiralMock as ServerEvent<unknown>)
    expect(titles(w)).toEqual(['Same request', 'Around the same time', 'Where'])
    expect(w.findAll('[data-test="related-row"]').map((a) => a.attributes('href'))).toEqual(['/smtp/m1', '/var-dump/d1'])
    expect(w.find('.event-page-extra').exists()).toBe(false)
  })

  it('stands under a page that has no side column', async () => {
    related.mockImplementation(found)
    const w = await open({ uuid: 'u', type: 'unknown', payload: {}, timestamp: 1 } as unknown as ServerEvent<unknown>)
    expect(w.get('.event-page-extra').text()).toContain('Same request')
  })

  it('an older server or nothing found: no block', async () => {
    related.mockImplementation(() => new Response('<!doctype html>'))
    const w = await open(sentrySpiralMock as ServerEvent<unknown>)
    expect(titles(w)).toEqual(['Where'])
  })
})
