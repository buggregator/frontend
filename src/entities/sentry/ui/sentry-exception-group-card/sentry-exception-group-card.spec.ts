import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { SentryErrorGroup } from '../../types'
import SentryExceptionGroupCard from './sentry-exception-group-card.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const group = (over: Partial<SentryErrorGroup> = {}): SentryErrorGroup => ({
  fingerprint: 'f1',
  exception_type: 'App\\Payments\\PaymentDeclinedException',
  exception_value: 'Card declined',
  count: 2,
  first_seen: '2026-12-10T10:00:00Z',
  last_seen: '2026-12-10T11:00:00Z',
  level: 'error',
  handled: false,
  sample_event_id: 'e1',
  ...over
})

// server#546: a message event's group has no exception type; its text comes
// as `message`. An exception's group keeps its type and value (#9406).
describe('SentryExceptionGroupCard', () => {
  it('an exception: the short type and the value, not the log line', () => {
    const w = mount(SentryExceptionGroupCard, { props: { group: group({ message: 'Payment failed' }) } })
    expect(w.get('.exc-group__exception-type').text()).toBe('PaymentDeclinedException')
    expect(w.get('.exc-group__message').text()).toBe('Card declined')
  })

  it('a message event: «Message» and its text', () => {
    const w = mount(SentryExceptionGroupCard, {
      props: { group: group({ exception_type: '', exception_value: '', message: 'Queue is stuck' }) }
    })
    expect(w.get('.exc-group__exception-type').text()).toBe('Message')
    expect(w.get('.exc-group__message').text()).toBe('Queue is stuck')
  })
})
