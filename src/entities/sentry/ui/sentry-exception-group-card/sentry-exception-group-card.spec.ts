import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { RouteName } from '@/shared/types'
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
// A real router: it throws on a link without an id, a stub does not.
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { template: '<i />' } },
    { path: '/error/:id', name: RouteName.SentryExceptionDetail, component: { template: '<i />' } }
  ]
})
const mountIt = (over: Partial<SentryErrorGroup> = {}) =>
  mount(SentryExceptionGroupCard, {
    props: { group: group(over) },
    global: { plugins: [router] }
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

  it('the row is a link to an event of the group', () => {
    expect(mountIt().attributes('href')).toBe('/error/e1')
  })

  it('an error sent without an id is a plain row, not marked as new', () => {
    const w = mountIt({ sample_event_id: '' })
    expect(w.element.tagName).toBe('DIV')
    expect(w.text()).toContain('PaymentDeclinedException')
    expect(w.classes()).not.toContain('exc-group--new')
  })

  it('a value without a type is the name, and is not called a message', () => {
    const w = mountIt({ exception_type: '', exception_value: 'Boom' })
    expect(w.get('.exc-group__name').text()).toBe('Boom')
    expect(w.text()).not.toContain('a message')
  })

  it('a long number is shortened, whole in the title', () => {
    const count = mountIt({ count: 12345 }).get('.exc-group__count')
    expect(count.text()).toBe('12K times')
    expect(count.attributes('title')).toBe('12345')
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
