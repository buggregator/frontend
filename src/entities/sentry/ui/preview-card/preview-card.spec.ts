import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import { useSentry } from '../../lib'
import { sentryLaravelMock } from '../../mocks'
import type { Sentry } from '../../types'
import PreviewCard from './preview-card.vue'

const { normalizeSentryEvent } = useSentry()

const eventWith = (traceId?: string) => {
  const event = structuredClone(sentryLaravelMock) as unknown as ServerEvent<Sentry>
  const contexts = { ...(event.payload.contexts ?? {}) }
  delete contexts.trace
  if (traceId) contexts.trace = { trace_id: traceId }
  event.payload.contexts = contexts
  return normalizeSentryEvent(event)
}

const mountCard = (traceId?: string) =>
  mount(PreviewCard, {
    props: { event: eventWith(traceId) },
    global: { stubs: { PreviewCard: { template: '<div><slot /></div>' }, SentryException: { template: '<div><slot /></div>' }, RouterLink: RouterLinkStub } }
  })

// An exception sent inside a trace links to that trace from the feed (#9237).
describe('Sentry PreviewCard: trace link', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('links to the trace when the exception has a trace id', () => {
    const link = mountCard('abc123').get('[data-test="sentry-card-trace"]')

    expect(link.text()).toBe('trace →')
    expect(link.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'sentry-trace-detail',
      params: { traceId: 'abc123' }
    })
  })

  it('reads the feed preview\'s top-level trace_id', () => {
    const event = eventWith()
    ;(event.payload as Sentry & { trace_id?: string }).trace_id = 'from-preview'
    const w = mount(PreviewCard, {
      props: { event },
      global: { stubs: { PreviewCard: { template: '<div><slot /></div>' }, SentryException: { template: '<div><slot /></div>' }, RouterLink: RouterLinkStub } }
    })

    expect(w.get('[data-test="sentry-card-trace"]').findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'sentry-trace-detail',
      params: { traceId: 'from-preview' }
    })
  })

  it('no link without a trace id', () => {
    expect(mountCard().find('[data-test="sentry-card-trace"]').exists()).toBe(false)
  })
})
