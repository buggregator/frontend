import { describe, expect, it } from 'vitest'
import { RouteName } from '@/shared/types'
import { observeItems } from './observe-nav'

const counts = { errors: 3, traces: 16, logs: 1234 }

// The «Observe» group of menu variant A (#9245, design #9236).
describe('observeItems', () => {
  it('Errors, Traces, Logs with their counts and pages', () => {
    expect(observeItems(counts, { sentry: true, monolog: true })).toEqual([
      { id: 'errors', label: 'Errors', icon: 'sentry', to: { name: RouteName.SentryExceptions }, count: '3' },
      { id: 'traces', label: 'Traces', icon: 'trace', to: { name: RouteName.Traces }, count: '16' },
      { id: 'logs', label: 'Logs', icon: 'monolog', to: { name: RouteName.Logs }, count: '999+' }
    ])
  })

  it('LLM calls last, while the server collects them', () => {
    const items = observeItems(counts, { sentry: true, monolog: true, genai: true })
    expect(items.map((i) => i.id)).toEqual(['errors', 'traces', 'logs', 'llm-calls'])
    expect(items[3]).toMatchObject({ label: 'LLM calls', to: { name: RouteName.LlmCalls }, count: null })
    expect(observeItems(counts, { sentry: false, monolog: false, genai: true }).map((i) => i.id)).toEqual(['llm-calls'])
  })

  it('no counts yet: no numbers', () => {
    expect(observeItems(null, { sentry: true, monolog: true }).map((i) => i.count)).toEqual([null, null, null])
  })

  it('a zero shows no number', () => {
    expect(observeItems({ errors: 0, traces: 2, logs: 0 }, { sentry: true, monolog: true }).map((i) => i.count)).toEqual([null, '2', null])
  })

  it('Logs with Monolog or Sentry: the page shows Monolog, Sentry and OTel logs (#9258)', () => {
    expect(observeItems(counts, { sentry: true, monolog: false }).map((i) => i.id)).toEqual(['errors', 'traces', 'logs'])
    expect(observeItems(counts, { sentry: false, monolog: true }).map((i) => i.id)).toEqual(['logs'])
    expect(observeItems(counts, { sentry: false, monolog: false })).toEqual([])
  })
})
