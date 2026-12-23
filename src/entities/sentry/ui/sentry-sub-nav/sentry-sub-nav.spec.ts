import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore } from '@/shared/stores'
import SentrySubNav from './sentry-sub-nav.vue'

const counts = { exceptions: 3, traces: 0, logs: 0, metrics: 0 }

// The counts must follow the same project and period as the lists under them.
describe('SentrySubNav: counts', () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(counts))))

  beforeEach(() => {
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const countsCalls = () =>
    (fetchMock.mock.calls as unknown as [string][]).filter(([url]) => url.includes('/api/sentry/counts'))

  const mountNav = async () => {
    mount(SentrySubNav, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
  }

  // Vitest fails the run on an unhandled rejection.
  it('a failed count keeps the last numbers', async () => {
    const wrapper = mount(SentrySubNav, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
    expect(wrapper.text()).toContain('Exceptions 3')
    fetchMock.mockImplementation(() => Promise.resolve(new Response('{}', { status: 500 })))
    useEventsStore().setActiveProjectKey('shop')
    await flushPromises()
    expect(wrapper.text()).toContain('Exceptions 3')
    fetchMock.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(counts))))
  })

  it('refetches counts when the period changes', async () => {
    await mountNav()
    expect(countsCalls()).toHaveLength(1)

    useEventsStore().setPeriod('1h')
    await flushPromises()

    expect(countsCalls()).toHaveLength(2)
    expect(countsCalls()[1][0]).toContain('window=1h')
  })

  it('refetches counts when the project changes', async () => {
    await mountNav()

    useEventsStore().setActiveProjectKey('shop')
    await flushPromises()

    expect(countsCalls()).toHaveLength(2)
    expect(countsCalls()[1][0]).toContain('project=shop')
  })
})

describe('SentrySubNav: tabs', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal(
      'fetch',
      // A server without crons: its tab (shown even with no monitors) stays out.
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('/api/crons')
            ? new Response('', { status: 404 })
            : new Response(JSON.stringify({ exceptions: 21, traces: 0, logs: 66, metrics: 0 }))
        )
      )
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('marks the current tab, shows counts, hides tabs without data (not Traces/Logs)', async () => {
    const wrapper = mount(SentrySubNav, {
      props: { current: 'logs' },
      global: { stubs: { RouterLink: RouterLinkStub } }
    })
    await flushPromises()

    expect(wrapper.get('nav').attributes('aria-label')).toBe('Sentry')
    expect(wrapper.findAll('a').map((a) => a.text())).toEqual(['Exceptions 21', 'Traces', 'Logs 66'])
    expect(wrapper.get('[data-test="sentry-tab-logs"]').attributes('aria-current')).toBe('page')
    expect(wrapper.get('[data-test="sentry-tab-exceptions"]').attributes('aria-current')).toBeUndefined()
  })

  it('Traces and Logs show with no data, so a traces-only project finds them (#9237)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('/api/crons')
            ? new Response('', { status: 404 })
            : new Response(JSON.stringify({ exceptions: 0, traces: 0, logs: 0, metrics: 0 }))
        )
      )
    )
    const wrapper = mount(SentrySubNav, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()

    expect(wrapper.findAll('a').map((a) => a.text())).toEqual(['Exceptions', 'Traces', 'Logs'])
  })

  it('the open tab shows even with no data (Metrics)', async () => {
    const wrapper = mount(SentrySubNav, {
      props: { current: 'metrics' },
      global: { stubs: { RouterLink: RouterLinkStub } }
    })
    await flushPromises()

    expect(wrapper.find('[data-test="sentry-tab-metrics"]').exists()).toBe(true)
  })
})

// Cron monitors are counted from /api/crons, not /counts (#6617).
describe('SentrySubNav: Crons tab', () => {
  const crons = (answer: Response) =>
    vi.fn((url: string) =>
      Promise.resolve(
        url.includes('/api/crons') ? answer : new Response(JSON.stringify({ exceptions: 1, traces: 0, logs: 0, metrics: 0 }))
      )
    )
  const monitor = { project: 'default', slug: 'backup', recent: [] }

  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  const render = async (current = '') => {
    const wrapper = mount(SentrySubNav, {
      props: { current: current as never },
      global: { stubs: { RouterLink: RouterLinkStub } }
    })
    await flushPromises()
    return wrapper
  }

  it('shows with the number of monitors', async () => {
    vi.stubGlobal('fetch', crons(new Response(JSON.stringify({ data: [monitor, { ...monitor, slug: 'b' }] }))))
    const wrapper = await render()
    expect(wrapper.get('[data-test="sentry-tab-crons"]').text()).toBe('Crons 2')
  })

  it('shows with no monitors yet, without a count: a new user finds the setup help there', async () => {
    vi.stubGlobal('fetch', crons(new Response(JSON.stringify({ data: [] }))))
    expect((await render()).get('[data-test="sentry-tab-crons"]').text()).toBe('Crons')
  })

  it('not before the server answered', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    const wrapper = mount(SentrySubNav, { global: { stubs: { RouterLink: RouterLinkStub } } })
    expect(wrapper.find('[data-test="sentry-tab-crons"]').exists()).toBe(false)
  })

  it('a failed load (500): hidden until the server answers', async () => {
    vi.stubGlobal('fetch', crons(new Response('', { status: 500 })))
    expect((await render()).find('[data-test="sentry-tab-crons"]').exists()).toBe(false)
  })

  it('an older server without /api/crons (404): no tab', async () => {
    vi.stubGlobal('fetch', crons(new Response('', { status: 404 })))
    expect((await render('crons')).find('[data-test="sentry-tab-crons"]').exists()).toBe(false)
  })
})

// Queue jobs are counted from the queues summary of the period (#6713).
describe('SentrySubNav: Queues tab', () => {
  const queues = (answer: () => Response) =>
    vi.fn((url: string) =>
      Promise.resolve(
        url.includes('/api/sentry/queues/summary')
          ? answer()
          : url.includes('/api/crons')
            ? new Response('', { status: 404 })
            : new Response(JSON.stringify({ exceptions: 1, traces: 0, logs: 0, metrics: 0 }))
      )
    )
  const summary = (jobs: number) => new Response(JSON.stringify({ jobs, failed: 0, retried: 0, attempts: jobs, avg_duration_ms: null, queues: [] }))

  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  const render = async (current = '') => {
    const wrapper = mount(SentrySubNav, {
      props: { current: current as never },
      global: { stubs: { RouterLink: RouterLinkStub } }
    })
    await flushPromises()
    return wrapper
  }

  it('shows with the number of jobs in the period, in the project and period', async () => {
    const fetchMock = queues(() => summary(7))
    vi.stubGlobal('fetch', fetchMock)
    useEventsStore().setActiveProjectKey('shop')
    useEventsStore().setPeriod('24h')
    const wrapper = await render()
    expect(wrapper.get('[data-test="sentry-tab-queues"]').text()).toBe('Queues 7')
    const url = (fetchMock.mock.calls as unknown as [string][]).find(([u]) => u.includes('/queues/summary'))![0]
    expect(url).toContain('project=shop')
    expect(url).toContain('window=24h')
  })

  it('no jobs: hidden, unless it is the open tab', async () => {
    vi.stubGlobal('fetch', queues(() => summary(0)))
    expect((await render()).find('[data-test="sentry-tab-queues"]').exists()).toBe(false)
    expect((await render('queues')).get('[data-test="sentry-tab-queues"]').text()).toBe('Queues')
  })

  it('an older server without queues (404): no tab, also when open', async () => {
    vi.stubGlobal('fetch', queues(() => new Response('', { status: 404 })))
    expect((await render('queues')).find('[data-test="sentry-tab-queues"]').exists()).toBe(false)
  })
})
