import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SentryNoExceptions from './sentry-no-exceptions.vue'

const mountIt = (traces: number, logs: number) =>
  mount(SentryNoExceptions, { props: { traces, logs }, global: { stubs: { RouterLink: RouterLinkStub } } })

// #9237: a project that sends traces and logs but no exception yet.
describe('SentryNoExceptions', () => {
  it('says what arrived and links to it', () => {
    const w = mountIt(4, 1)

    expect(w.text()).toContain('No exceptions yet')
    expect(w.text()).toContain('4 traces, 1 log arrived.')
    expect(w.get('[data-test="sentry-no-exceptions-traces"]').findComponent(RouterLinkStub).props('to')).toEqual({ name: 'sentry-traces' })
    expect(w.get('[data-test="sentry-no-exceptions-logs"]').findComponent(RouterLinkStub).props('to')).toEqual({ name: 'sentry-logs' })
  })

  it('only traces: no logs link', () => {
    const w = mountIt(1, 0)

    expect(w.text()).toContain('1 trace arrived.')
    expect(w.find('[data-test="sentry-no-exceptions-logs"]').exists()).toBe(false)
  })
})
