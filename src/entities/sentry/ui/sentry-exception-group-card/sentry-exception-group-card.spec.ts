import { mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { useOpenedErrors } from '../../lib/use-opened-errors'
import type { SentryErrorGroup } from '../../types'
import SentryExceptionGroupCard from './sentry-exception-group-card.vue'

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
const mountIt = (over: Partial<SentryErrorGroup> = {}) =>
  mount(SentryExceptionGroupCard, {
    props: { group: group(over) },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })

// server#546: a message event's group has no exception type; its text comes
// as `message`. An exception's group keeps its type and value (#9406).
describe('SentryExceptionGroupCard', () => {
  beforeEach(() => localStorage.clear())

  it('an exception: the short type and the value, not the log line', () => {
    const w = mountIt({ message: 'Payment failed' })
    expect(w.get('.exc-group__name').text()).toBe('PaymentDeclinedException')
    expect(w.get('.exc-group__text').text()).toBe('Card declined')
  })

  it('a message event is named by its text', () => {
    const w = mountIt({ exception_type: '', exception_value: '', message: 'Queue is stuck' })
    expect(w.get('.exc-group__name').text()).toBe('Queue is stuck')
    expect(w.get('.exc-group__text').text()).toBe('a message, not an exception')
  })

  it('the row is a link to the newest event of the group', () => {
    expect(mountIt().getComponent(RouterLinkStub).props('to')).toMatchObject({ params: { id: 'e1' } })
  })

  it('says how often, and «not caught» only when it was not', () => {
    expect(mountIt().get('.exc-group__count').text()).toBe('2 times')
    expect(mountIt().text()).toContain('not caught')
    expect(mountIt({ handled: true }).text()).not.toContain('not caught')
  })

  it('is marked until its event was opened, in words too', () => {
    const w = mountIt({ sample_event_id: 'fresh' })
    expect(w.classes()).toContain('exc-group--new')
    expect(w.text()).toContain('not opened yet')
    useOpenedErrors().markOpened('fresh' as never)
    const seen = mountIt({ sample_event_id: 'fresh' })
    expect(seen.classes()).not.toContain('exc-group--new')
  })
})
