import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LogLine } from '@/entities/sentry/lib'
import LogLineRow from './log-line-row.vue'

vi.mock('@/shared/lib/clipboard', () => ({ copyTextToClipboard: vi.fn(() => Promise.resolve()) }))

// Which trace ids the server has stored (GET /traces/known, #9251 rule).
const knownIds = new Set<string>(['aca37ea6'])
vi.mock('@/entities/sentry/lib', async (importOriginal) => {
  const { computed, toValue } = await import('vue')
  return {
    ...(await importOriginal<typeof import('@/entities/sentry/lib')>()),
    useKnownTrace: (id: () => string | null) => computed(() => knownIds.has(toValue(id) ?? ''))
  }
})

// A row of GET /api/logs: a Monolog line unless `over` says otherwise.
const logLine = (id: string, over: Partial<LogLine> = {}): LogLine => {
  const source = over.source ?? 'monolog'
  return {
    source,
    id,
    level: 'info',
    level_name: source === 'monolog' ? 'INFO' : 'info',
    body: `line ${id}`,
    channel: source === 'monolog' ? 'app' : '',
    service_name: source === 'monolog' ? '' : 'checkout-api',
    trace_id: '',
    span_id: '',
    timestamp: '2026-11-22T13:00:00.000Z',
    project: 'default',
    attributes: source === 'monolog' ? { context: {}, extra: [] } : {},
    ...over
  }
}

// Moved from the Monolog row (MonologLogRow) when the Logs page took every source (#9258).
const monolog = logLine('u1', {
  level: 'error',
  level_name: 'ERROR',
  body: 'OrderFailedException: checkout-api returned 500\nstack…',
  trace_id: 'aca37ea6',
  attributes: {
    context: { cart_id: 8812, user_id: 42 },
    extra: { hostname: 'anna-mbp', trace_id: 'aca37ea6' }
  }
})
const otel = logLine('o1', {
  source: 'otel',
  level: 'warn',
  level_name: 'WARN',
  body: 'Slow query',
  service_name: 'checkout-api',
  attributes: { 'db.system': { value: 'postgresql', type: 'string' }, 'db.rows': 12 }
})

const render = (props: Record<string, unknown> = {}) =>
  mount(LogLineRow, {
    props: { line: monolog, 'onUpdate:expanded': () => {}, ...props },
    global: {
      stubs: {
        RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
        MonologBody: {
          props: ['message', 'context', 'extra'],
          template: '<div class="body">{{ JSON.stringify(context) }}</div>'
        }
      }
    }
  })

describe('LogLineRow', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('shows level, source, channel, the first line of the message and a context summary', () => {
    const wrapper = render()
    expect(wrapper.attributes('data-level')).toBe('error')
    expect(wrapper.classes()).toContain('log-row--error')
    expect(wrapper.get('[data-test="log-level"]').text()).toBe('Error')
    expect(wrapper.get('[data-test="log-source"]').text()).toBe('Monolog')
    expect(wrapper.get('[data-test="log-origin"]').text()).toBe('app')
    expect(wrapper.get('[data-test="log-message"]').text()).toBe(
      'OrderFailedException: checkout-api returned 500'
    )
    expect(wrapper.get('.log-row__summary').text()).toBe('cart_id=8812 user_id=42')
  })

  it('an OTel line: its source, service and level colour, no red mark', () => {
    const wrapper = render({ line: otel })
    expect(wrapper.get('[data-test="log-source"]').text()).toBe('OTel')
    expect(wrapper.get('[data-test="log-source"]').attributes('title')).toBe('OpenTelemetry')
    expect(wrapper.get('[data-test="log-origin"]').text()).toBe('checkout-api')
    expect(wrapper.get('[data-test="log-level"]').classes()).toContain('log-row__level--warn')
    expect(wrapper.classes()).not.toContain('log-row--error')
    expect(wrapper.find('.log-row__summary').exists()).toBe(false)
  })

  it('«trace →» to the trace page when the line has a trace id', () => {
    const link = render().get('[data-test="log-trace-link"]')
    expect(link.text()).toBe('trace')
    expect(link.find('[data-icon="arrow-right"]').exists()).toBe(true)
    expect(JSON.parse(link.attributes('data-to')!)).toEqual({
      name: 'sentry-trace-detail',
      params: { traceId: 'aca37ea6' }
    })
    expect(render({ line: otel }).find('[data-test="log-trace-link"]').exists()).toBe(false)
  })

  it('no «trace →» for a trace the server has not stored', () => {
    knownIds.delete('aca37ea6')
    try {
      expect(render().find('[data-test="log-trace-link"]').exists()).toBe(false)
    } finally {
      knownIds.add('aca37ea6')
    }
  })

  it('marks every search word in the message', () => {
    const wrapper = render({ terms: ['order', 'returned'] })
    expect(wrapper.findAll('mark').map((m) => m.text())).toEqual(['Order', 'returned'])
  })

  it('expands on click and folds on Enter', async () => {
    const wrapper = render()
    expect(wrapper.find('[data-test="log-details"]').exists()).toBe(false)
    await wrapper.get('.log-row__line').trigger('click')
    expect(wrapper.find('[data-test="log-details"]').exists()).toBe(true)
    await wrapper.get('[data-test="expandable-row-toggle"]').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:expanded')).toEqual([[true], [false]])
  })

  it('expanded Monolog: context and extra, and all lines of the request', () => {
    const wrapper = render({ expanded: true })
    expect(wrapper.get('.body').text()).toContain('8812')
    expect(wrapper.find('[data-test="log-attributes"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="log-same-request"]').text()).toContain('aca37ea6')
    const logs = wrapper.get('[data-test="log-trace-logs"]')
    expect(logs.text()).toBe('All lines of this request')
    expect(JSON.parse(logs.attributes('data-to')!)).toEqual({
      name: 'logs',
      query: { trace: 'aca37ea6', window: 'all' }
    })
  })

  it('expanded Sentry/OTel: the message and the attributes as key/value', () => {
    const wrapper = render({ line: otel, expanded: true })
    expect(wrapper.find('.body').exists()).toBe(false)
    expect(wrapper.get('.log-row__full').text()).toBe('Slow query')
    const attrs = wrapper.get('[data-test="log-attributes"]')
    expect(attrs.findAll('dt').map((d) => d.text())).toEqual(['db.rows', 'db.system'])
    expect(attrs.findAll('dd').map((d) => d.text())).toEqual(['12', 'postgresql'])
    expect(wrapper.find('[data-test="log-same-request"]').exists()).toBe(false)
  })

  it('copies the line', async () => {
    const wrapper = render({ expanded: true, line: { ...monolog } as LogLine })
    await wrapper.get('[data-test="log-copy"]').trigger('click')
    await new Promise((r) => setTimeout(r))
    expect(wrapper.get('[data-test="log-copy"]').text()).toBe('Copied')
  })

  // In a trace's «Related logs» (#6533): «span →» for a span of the trace, no
  // link to the trace on screen.
  it('inside a trace: «span →» for its span, no «trace →»', async () => {
    const spans = new Set(['s1'])
    const own = render({ line: { ...otel, trace_id: 'aca37ea6', span_id: 's1' }, traceSpans: spans })
    expect(own.find('[data-test="log-trace-link"]').exists()).toBe(false)
    await own.get('[data-test="log-span"]').trigger('click')
    expect(own.emitted('span')).toEqual([['s1']])

    const monologInTrace = render({ traceSpans: spans })
    expect(monologInTrace.find('[data-test="log-span"]').exists()).toBe(false)
    expect(monologInTrace.find('[data-test="log-trace-link"]').exists()).toBe(false)
  })
})
