import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useProfiler } from '../../lib'
import { profilerMock } from '../../mocks'
import ProfilerPage from './profiler-page.vue'

setActivePinia(createPinia())
const { normalizeProfilerEvent } = useProfiler()

describe('ProfilerPage: tabs (#6737 A)', () => {
  it('Call graph, Flamechart, Top functions as a tablist; only the open view is mounted', async () => {
    const w = mount(ProfilerPage, {
      props: { event: normalizeProfilerEvent(profilerMock as never) },
      global: { stubs: { CallGraph: true, FlameGraph: true, TopFunctions: true } },
    })
    expect(w.get('[role="tablist"]').attributes('aria-label')).toBe('Event sections')
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Call graph', 'Flamechart', 'Top functions'])
    expect(w.find('call-graph-stub').exists()).toBe(true)
    await w.findAll('[role="tab"]')[2].trigger('click')
    expect(w.find('call-graph-stub').exists()).toBe(false)
    expect(w.find('top-functions-stub').exists()).toBe(true)
  })
})

describe('ProfilerPage: a profile sampled by Sentry (#527)', () => {
  const mountPage = (payload: object) =>
    mount(ProfilerPage, {
      props: { event: normalizeProfilerEvent({ ...profilerMock, payload: { ...profilerMock.payload, ...payload } } as never) },
      global: { stubs: { CallGraph: true, FlameGraph: true, TopFunctions: true, RouterLink: RouterLinkStub } },
    })

  it('says it is wall time only and links to its trace', () => {
    const w = mountPage({
      source: 'sentry', sampled: true, samples: 120, period_ns: 10_100_000, trace_id: 'abc',
      peaks: { ct: 120, wt: 1_212_000, cpu: 0, mu: 0, pmu: 0 },
    })
    expect(w.get('.profiler-page__sampled').text()).toContain('Sampled by Sentry · wall time only · 120 samples, one every 10.1 ms')
    expect(w.getComponent(RouterLinkStub).props('to')).toEqual({ name: 'sentry-trace-detail', params: { traceId: 'abc' } })
  })

  it('shows no note for a full profile', () => {
    expect(mountPage({}).find('.profiler-page__sampled').exists()).toBe(false)
  })

  it('is marked «Sentry» in the feed', () => {
    const labels = normalizeProfilerEvent({ ...profilerMock, payload: { ...profilerMock.payload, source: 'sentry', sampled: true } } as never).labels
    expect(labels).toContainEqual({ text: 'Sentry', color: 'violet' })
  })
})

// #421: `sampled` is not Sentry; every profile says where it came from.
describe('ProfilerPage: the source of any profile (#421)', () => {
  const event = (payload: object) =>
    normalizeProfilerEvent({ ...profilerMock, payload: { ...profilerMock.payload, ...payload } } as never)
  const mountPage = (payload: object) =>
    mount(ProfilerPage, {
      props: { event: event(payload) },
      global: { stubs: { CallGraph: true, FlameGraph: true, TopFunctions: true, RouterLink: RouterLinkStub } },
    })

  it('a sampled profile from elsewhere is not labelled Sentry', () => {
    const labels = event({ sampled: true, type: 'Speedscope' }).labels
    expect(labels).toContainEqual({ text: 'Speedscope', color: 'violet' })
    expect(JSON.stringify(labels)).not.toContain('Sentry')
    const note = mountPage({ sampled: true, type: 'Speedscope', metrics: ['cpu'], samples: 40 }).get('[data-test="profile-note"]').text()
    expect(note).toContain('Sampled profile · Speedscope · CPU only · 40 samples')
  })

  it('names the format and the file of a profile read from a file', () => {
    expect(event({ type: 'SPX', filename: 'spx-full-1.txt' }).labels).toContainEqual({ text: 'SPX', color: 'violet' })
    expect(mountPage({ type: 'SPX', filename: 'spx-full-1.txt' }).get('[data-test="profile-note"]').text())
      .toContain('SPX · file spx-full-1.txt')
  })

  it('a trace id alone links to the trace, whatever the source', () => {
    expect(mountPage({ trace_id: 'abc' }).getComponent(RouterLinkStub).props('to'))
      .toEqual({ name: 'sentry-trace-detail', params: { traceId: 'abc' } })
  })
})
