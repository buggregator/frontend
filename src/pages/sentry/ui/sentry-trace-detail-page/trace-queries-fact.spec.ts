import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import SentryTraceDetailPage from './sentry-trace-detail-page.vue'

// OTel database spans come with op «db» and peer_type «unknown»: the lanes
// count them as queries, the line of facts must say the same (#12590).
const { fetchDetail } = vi.hoisted(() => ({ fetchDetail: vi.fn() }))
vi.mock('vue-router', async (orig) => ({
  ...(await orig<object>()),
  useRoute: () => ({ params: { traceId: 't1' }, query: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}))
vi.mock('@/entities/sentry', async (orig) => ({
  ...(await orig<object>()),
  useSentryTraces: () => ({ fetchDetail })
}))
vi.mock('../../lib/use-trace-markers', async () => {
  const { ref } = await import('vue')
  return { useTraceMarkers: () => ({ markers: ref([]), error: ref('') }) }
})

it('counts an OTel database span as a query, as the lanes do', async () => {
  fetchDetail.mockResolvedValue({
    trace_id: 't1',
    transaction: { transaction_name: 'POST /checkout', op: 'http.server', duration_ms: 600, status: 'ok', span_id: 'r', start_ts: '2026-12-24T23:01:18Z' },
    spans: [{ span_id: 'a', parent_span_id: 'r', op: 'db', peer_type: 'unknown', source: 'otel', description: 'UPDATE stock', start_offset_ms: 10, duration_ms: 75, is_error: false, status: 'ok', attributes: {} }],
    related_errors: [],
    related_log_count: 0
  })
  const w = mount(SentryTraceDetailPage, { shallow: true, global: { stubs: { RouterLink: RouterLinkStub, FactLine: false } } })
  await flushPromises()
  expect(w.get('[data-test="trace-facts"]').text()).toContain('Queries 1, 75 ms')
})
