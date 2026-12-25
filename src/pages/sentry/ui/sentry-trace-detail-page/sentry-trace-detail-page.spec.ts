import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { StatusPanel } from '@/shared/ui'
import SentryTraceDetailPage from './sentry-trace-detail-page.vue'

const fetchDetail = vi.fn()
const push = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { traceId: 't1' }, query: {} }),
  useRouter: () => ({ replace: vi.fn(), push }),
}))
vi.mock('@/entities/sentry', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSentryTraces: () => ({ fetchDetail }),
  useTraceView: () => ({ view: ref('request'), select: vi.fn() }),
}))
vi.mock('../../lib/use-trace-markers', () => ({ useTraceMarkers: () => ({ markers: ref([]), error: ref(null) }) }))

const detail = (profile_uuid?: string | null, summary?: object) => ({
  summary,
  trace_id: 't1',
  transaction: {
    id: 'tx1', transaction_name: 'GET /', op: 'http.server', status: 'ok',
    start_ts: '', end_ts: '', duration_ms: 12, profile_uuid,
  },
  spans: [],
  related_errors: [],
})

const mountPage = async () => {
  const w = mount(SentryTraceDetailPage, {
    shallow: true,
    global: { stubs: { RouterLink: RouterLinkStub, FactLine: false } },
  })
  await flushPromises()
  return w
}

describe('SentryTraceDetailPage: profile link (#527)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchDetail.mockReset()
  })

  it('links to the profiler event the SDK sent with the transaction', async () => {
    fetchDetail.mockResolvedValue(detail('p-uuid'))
    const w = await mountPage()
    const link = w.findAllComponents(RouterLinkStub).find((l) => l.attributes('data-test') === 'trace-profile-link')
    expect(link?.text()).toBe('Profile')
    expect(link?.props('to')).toEqual({ name: 'event-page', params: { type: 'profiler', id: 'p-uuid' } })
  })

  it('shows no link without a profile', async () => {
    fetchDetail.mockResolvedValue(detail(null))
    const w = await mountPage()
    expect(w.find('[data-test="trace-profile-link"]').exists()).toBe(false)
  })
})

// The page says what the list row says (server#540 summary, #9237).
describe('SentryTraceDetailPage: counts from the summary', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchDetail.mockReset()
  })

  it('spans and errors as the server counted them', async () => {
    fetchDetail.mockResolvedValue(
      detail(null, { span_count: 5, error_count: 2, failed_spans: 1, exceptions: 1, error_logs: 0, status: 'error' })
    )
    const w = await mountPage()
    const facts = w.get('[data-test="trace-facts"]').text()
    expect(facts).toContain('Spans 5')
    expect(facts).toContain('Failed 1')
    expect(facts).toContain('Errors 1')
  })

  it('an older server without a summary: the spans it sent, no errors', async () => {
    fetchDetail.mockResolvedValue(detail(null))
    const w = await mountPage()
    const facts = w.get('[data-test="trace-facts"]').text()
    expect(facts).toContain('Spans 0')
    expect(facts).not.toMatch(/Failed|Errors/)
  })
})

// A deleted trace and a server that failed are two things (#11885): only the
// second gets «Try again».
describe('SentryTraceDetailPage: nothing to show', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchDetail.mockReset()
    push.mockReset()
  })

  it('404: «Trace not found», the button opens the list, no redirect', async () => {
    fetchDetail.mockRejectedValue(Object.assign(new Error('not found'), { status: 404 }))
    const panel = (await mountPage()).getComponent(StatusPanel)
    expect(panel.props('title')).toBe('Trace not found')
    expect(push).not.toHaveBeenCalled()
    panel.vm.$emit('action')
    expect(push).toHaveBeenCalledWith({ name: 'sentry-traces' })
  })

  it('another error: «Try again» loads the trace', async () => {
    fetchDetail.mockRejectedValueOnce(Object.assign(new Error('Server error'), { status: 500 }))
    fetchDetail.mockResolvedValueOnce(detail(null))
    const w = await mountPage()
    const panel = w.getComponent(StatusPanel)
    expect(panel.props()).toMatchObject({ tone: 'error', actionLabel: 'Try again', text: 'The server answered 500.' })
    panel.vm.$emit('action')
    await flushPromises()
    expect(w.findComponent(StatusPanel).exists()).toBe(false)
    expect(w.emitted('name')).toEqual([['GET /']])
  })
})
