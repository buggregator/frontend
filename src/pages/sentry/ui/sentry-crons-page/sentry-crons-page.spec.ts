import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, shallowRef } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { providePane, type PaneList, type PaneName } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import SentryCronsPage from './sentry-crons-page.vue'

vi.mock('@/entities/sentry/lib/use-sentry-events-bus', () => ({ onSentryEvent: vi.fn() }))
vi.mock('@/widgets/ui', () => ({
  SetupGuide: {
    props: ['sectionId', 'sectionTitle', 'kicker'],
    template: '<div class="setup-stub" :data-section="sectionId" :data-kicker="kicker" />'
  }
}))

const now = Date.now()
const monitor = (slug: string, last_status = 'ok') => ({
  project: 'default', slug, source: 'sentry', schedule: { type: 'crontab', value: '0 3 * * *' }, timezone: 'UTC',
  checkin_margin: 1, max_runtime: 30, last_status, last_checkin_at: null,
  next_expected_at: new Date(now + 3_600_000).toISOString(), created_at: new Date(now).toISOString(),
  recent: [{ status: last_status, started_at: new Date(now - 60_000).toISOString() }]
})

const page = { template: '<div/>' }
const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/crons', component: page },
      ...Object.values(RouteName).map((name) => ({ path: `/r/${name}/:a?/:b?/:c?`, name, component: page }))
    ]
  })
let router: Router

const fetchMock = vi.fn()

// The table and the job view are async components: wait for their import.
const settle = async () => {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

const render = async (query = '') => {
  await router.push(`/crons${query}`)
  const w = mount(SentryCronsPage, { global: { plugins: [router] } })
  await settle()
  return w
}

describe('SentryCronsPage', () => {
  beforeEach(() => {
    router = makeRouter()
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('default')
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })

  afterEach(() => vi.unstubAllGlobals())

  it('loading: the shared skeleton, announced', () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const w = mount(SentryCronsPage, { global: { plugins: [router] } })
    const loading = w.get('[data-test="crons-loading"]')
    expect(loading.attributes('role')).toBe('status')
    expect(loading.attributes('aria-label')).toBe('Loading cron jobs')
    expect(loading.classes()).toContain('skeleton--card')
  })

  it('empty: the shared setup guide of the Crons section', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [] })))
    const w = await render()
    const guide = w.get('[data-test="crons-empty"]')
    expect(guide.attributes('data-section')).toBe('crons')
    expect(guide.attributes('data-kicker')).toBe('Crons')
  })

  it('error: what failed and a retry', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }))
    const w = await render()
    expect(w.get('[role="alert"]').text()).toContain('Could not load cron jobs')

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ data: [monitor('backup')] })))
    await w.get('.status-panel__action').trigger('click')
    await settle()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.text()).toContain('backup')
  })

  it('an older server: says so instead of an error', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 404 }))
    const w = await render()
    expect(w.find('[data-test="crons-unsupported"]').exists()).toBe(true)
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })

  it('the list: «Needs attention» and «Running» are counted filters', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: [monitor('backup'), monitor('orders-sync', 'error'), monitor('sitemap', 'in_progress')] }))
    )
    const w = await render()
    expect(w.get('[data-test="crons-show-attention"]').text()).toMatch(/Needs attention\s*1/)
    expect(w.get('[data-test="crons-show-running"]').text()).toMatch(/Running\s*1/)
    expect(w.findAll('[data-test="cron-row"]')).toHaveLength(3)

    await w.get('[data-test="crons-show-attention"]').trigger('click')
    await flushPromises()
    expect(w.findAll('[data-test="cron-row"]').map((r) => r.get('a').text())).toEqual(['orders-sync'])

    await w.get('[data-test="crons-show-running"]').trigger('click')
    await flushPromises()
    expect(w.findAll('[data-test="cron-row"]')).toHaveLength(2)

    await w.get('[data-test="filter-reset"]').trigger('click')
    await flushPromises()
    await w.get('.search-field__input').setValue('site')
    expect(w.findAll('[data-test="cron-row"]').map((r) => r.get('a').text())).toEqual(['sitemap'])
  })

  it('the filter and the search are in the URL', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: [monitor('backup'), monitor('orders-sync', 'error')] }))
    )
    const w = await render('?show=attention&q=orders')
    expect(w.findAll('[data-test="cron-row"]')).toHaveLength(1)
    expect(w.get('[data-test="crons-show-attention"]').attributes('aria-pressed')).toBe('true')

    await w.get('[data-test="filter-reset"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    await w.get('[data-test="filter-restore"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ show: 'attention', q: 'orders' })
  })

  it('no match: says so, and «Clear filter» brings every job back', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [monitor('backup'), monitor('sitemap')] })))
    const w = await render()
    await w.get('[data-test="crons-show-attention"]').trigger('click')
    await flushPromises()
    await w.get('.search-field__input').setValue('nothing')
    expect(w.findAll('[data-test="cron-row"]')).toHaveLength(0)
    expect(w.get('[data-test="crons-no-match"]').text()).toContain('No job matches')

    await w.get('[data-test="crons-no-match"] .status-panel__action').trigger('click')
    await flushPromises()
    expect(w.findAll('[data-test="cron-row"]')).toHaveLength(2)
    expect((w.get('.search-field__input').element as HTMLInputElement).value).toBe('')
  })

  // Desk: the list and what is opened from it, each in a pane.
  const renderInPane = async (name: PaneName, query = '') => {
    await router.push(`/crons${query}`)
    const list = shallowRef<PaneList>()
    const Pane = defineComponent(() => {
      providePane({
        name, list, width: ref(400), openId: computed(() => 'all'), isAddressed: computed(() => true),
        isPicked: computed(() => true), isBeside: computed(() => true), ownsKey: () => true
      })
      return () => h(SentryCronsPage)
    })
    const w = mount(Pane, { global: { plugins: [router] } })
    await settle()
    return { w, list }
  }
  const answer = () => fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: [monitor('backup', 'error'), monitor('report')] })))

  it('beside its jobs the list has «All crons» first, so it opens by itself', async () => {
    answer()
    const { w, list } = await renderInPane('list')
    const first = w.get('.event-row')
    expect(first.text()).toMatch(/All crons\s*2 jobs, 1 needs a look/)
    expect(first.classes()).toContain('event-row--selected')
    expect(list.value?.offers.map(({ id }) => id)).toEqual(['all', 'default/backup', 'default/report'])
  })

  it.each([['no job yet', 200], ['a failed load', 500], ['a server without crons', 404]])('%s: nothing to open, the page stands alone', async (_, status) => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: [] }), { status }))
    const { list } = await renderInPane('list')
    expect(list.value?.offers).toEqual([])
  })

  it('a search leaves only the jobs it finds', async () => {
    answer()
    const { list } = await renderInPane('list', '?q=rep')
    expect(list.value?.offers.map(({ id }) => id)).toEqual(['default/report'])
  })

  it('opened, it is the table of all jobs without filters', async () => {
    answer()
    const { w, list } = await renderInPane('detail', '?view=all')
    expect(w.findAll('[data-test="cron-row"]')).toHaveLength(2)
    expect(w.find('.filter-bar').exists()).toBe(false)
    expect(list.value).toBeUndefined()
  })
})
