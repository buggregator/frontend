import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSettingsStore } from '../../../stores'
import barSource from './filter-bar.vue?raw'
import { useQueryFilters } from './use-query-filters'
import { FilterBar, type BarFilter, type BarPatch } from './index'

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('../field-list.vue'))

const filter = (id: string, over: Partial<BarFilter> = {}): BarFilter => ({
  id,
  label: id,
  kind: 'multi',
  value: [],
  options: [{ value: 'a' }, { value: 'b' }],
  ...over
})
// Out of order on purpose: the bar has its own.
const FILTERS = [
  filter('user', { rare: true, hint: 'Sentry' }),
  filter('channel', { canExclude: true }),
  filter('level', { kind: 'choice' }),
  filter('source', { kind: 'source', allCount: 7 })
]

let bar: ReturnType<typeof mountBar>
// A page that keeps the state, as the real ones do.
const mountBar = (start: BarFilter[] = FILTERS, search = '') => {
  const filters = ref(start)
  const text = ref(search)
  const patches: BarPatch[] = []
  const w = mount(
    defineComponent(() => () =>
      h(FilterBar, {
        label: 'logs',
        filters: filters.value,
        search: text.value,
        copyLink: true,
        'onUpdate:search': (v: string) => (text.value = v),
        onApply: (patch: BarPatch) => {
          patches.push(patch)
          if (patch.search !== undefined) text.value = patch.search
          filters.value = filters.value.map((f) => ({ ...f, ...patch.filters[f.id] }))
        }
      })
    ),
    { attachTo: document.body }
  )
  const ids = () => w.findAll('.bar-filter').map((f) => f.attributes('data-filter'))
  const valueOf = (id: string) => filters.value.find((f) => f.id === id)!.value
  return { w, ids, patches, text, valueOf }
}
const press = async (key: string, init: KeyboardEventInit = {}) => {
  ;(document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  )
  await flushPromises()
}
const screen = (width: number) =>
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: width <= Number(/max-width:\s*(\d+)/.exec(media)?.[1] ?? -1),
    media,
    addEventListener: () => {},
    removeEventListener: () => {}
  }))

beforeEach(() => {
  setActivePinia(createPinia())
  screen(1440)
})
afterEach(() => {
  bar?.w.unmount()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('FilterBar', () => {
  // #11898: the list of Type stood over the bar, off by the menu and the header.
  // jsdom does not see the styles. floating-ui counts a query container as the
  // origin of a fixed list, browsers do not: the list lands off its button.
  it('the bar is no query container', () => {
    expect(barSource).toContain('contain: inline-size')
    expect(barSource).not.toMatch(/^\s*container(-type)?:/m)
  })

  it('draws the filters in the fixed order, the rare ones under «+ Filter»', () => {
    bar = mountBar()
    expect(bar.ids()).toEqual(['source', 'level', 'channel'])
    expect(bar.w.get('[data-filter="source"] .ui-seg__count').text()).toBe('7')
    expect(bar.w.find('[data-test="filter-more"]').exists()).toBe(true)
  })

  it('«+ Filter» adds a field and opens its values; a rare one that is on is in the bar', async () => {
    bar = mountBar()
    await bar.w.get('[data-test="filter-more"] button').trigger('click')
    await flushPromises()
    expect(bar.w.get('[data-value="user"]').text()).toContain('Sentry')
    await bar.w.get('[data-value="user"]').trigger('click')
    await flushPromises()
    expect(bar.ids()).toEqual(['source', 'level', 'channel', 'user'])
    expect(bar.w.get('[data-filter="user"] [data-test="picker-field"]').attributes('aria-expanded')).toBe('true')
    expect(bar.w.find('[data-test="filter-more"]').exists()).toBe(false)
  })

  it('Reset takes all off in one change; they come back until the next change', async () => {
    bar = mountBar(FILTERS.map((f) => (f.id === 'channel' ? { ...f, value: ['a'], not: ['b'] } : f)), 'order')
    const reset = bar.w.get('[data-test="filter-reset"]')
    expect(reset.attributes('aria-label')).toBe('Reset 2 filters')
    await reset.trigger('click')
    expect(bar.patches).toEqual([{ search: '', filters: { channel: { value: [], not: [] } } }])

    await bar.w.get('[data-test="filter-restore"]').trigger('click')
    expect(bar.patches.at(-1)).toEqual({ search: 'order', filters: { channel: { value: ['a'], not: ['b'] } } })

    await bar.w.get('[data-test="filter-reset"]').trigger('click')
    await bar.w.findAll('[data-filter="level"] button')[0].trigger('click')
    expect(bar.w.find('[data-test="filter-restore"]').exists()).toBe(false)
  })

  it('Copy link is there only with something on', async () => {
    bar = mountBar()
    expect(bar.w.find('[data-test="filter-copy-link"]').exists()).toBe(false)
    bar.text.value = 'order'
    await flushPromises()
    expect(bar.w.find('[data-test="filter-copy-link"]').exists()).toBe(true)
  })

  it('a link with two sources presses none, not «All»', () => {
    bar = mountBar([filter('source', { kind: 'source', value: ['a', 'b'] })])
    expect(bar.w.findAll('[aria-pressed="true"]')).toHaveLength(0)
  })

  it('keys: Shift F, ← →, Delete on a filter, Shift R', async () => {
    bar = mountBar(FILTERS.map((f) => (f.id === 'level' ? { ...f, value: ['a'] } : f)), 'order')
    await press('F', { shiftKey: true })
    expect(document.activeElement).toBe(bar.w.get('[data-filter="source"] button').element)
    for (let i = 0; i < 3; i++) await press('ArrowRight')
    expect(document.activeElement).toBe(bar.w.get('[data-filter="level"] button').element)
    await press('Delete')
    expect(bar.valueOf('level')).toEqual([])
    expect(bar.text.value).toBe('order')
    await press('ArrowLeft')
    await press('R', { shiftKey: true })
    expect(bar.text.value).toBe('')
  })

  it('single-key shortcuts off: Shift F and Shift R do nothing', async () => {
    useSettingsStore().changeSingleKeyShortcuts()
    bar = mountBar(FILTERS, 'order')
    await press('F', { shiftKey: true })
    await press('R', { shiftKey: true })
    expect(document.activeElement).toBe(document.body)
    expect(bar.text.value).toBe('order')
  })

  it('phone: every filter is a field, those that are on come first', () => {
    screen(390)
    bar = mountBar(FILTERS.map((f) => (f.id === 'channel' ? { ...f, value: ['a'] } : f)))
    expect(bar.ids()).toEqual(['channel', 'source', 'level'])
    expect(bar.w.find('.ui-seg, .choice-chips').exists()).toBe(false)
  })

  it('the focus stays in the bar: Delete on ×, on a rare filter of a link, reset, undo', async () => {
    useSettingsStore().isSingleKeyShortcutsEnabled = true
    const inBar = () => bar.w.element.contains(document.activeElement)
    bar = mountBar([filter('user', { rare: true, value: ['x'] }), filter('channel', { value: ['y'] })])
    const user = () => bar.w.get('[data-filter="user"]')
    ;(user().get('[data-test="picker-field-clear"]').element as HTMLElement).focus()
    await press('Delete')
    expect(document.activeElement).toBe(user().get('button').element)

    await press('R', { shiftKey: true })
    expect(bar.ids()).not.toContain('user')
    expect((document.activeElement as HTMLElement).dataset.test).toBe('filter-restore')
    ;(document.activeElement as HTMLElement).click()
    await flushPromises()
    expect(bar.valueOf('channel')).toEqual(['y'])
    expect(inBar()).toBe(true)
  })

  it('the undo stays when a filter of the page only comes later', async () => {
    const w = mount(FilterBar, { props: { label: 'jobs', filters: [filter('status', { value: ['a'] })] } })
    await w.get('[data-test="filter-reset"]').trigger('click')
    await w.setProps({ filters: [filter('status')] })
    await w.setProps({ filters: [filter('status'), filter('queue')] })
    expect(w.find('[data-test="filter-restore"]').exists()).toBe(true)
  })

  it('a search the address does not have is not promised by «Copy link»', async () => {
    const props = { label: 'events', copyLink: true, searchNotInLink: true, search: 'order' }
    const link = '[data-test="filter-copy-link"]'
    const w = mount(FilterBar, { props: { ...props, filters: [filter('channel')] } })
    expect(w.find(link).exists()).toBe(false)
    await w.setProps({ filters: [filter('channel', { value: ['y'] })] })
    expect(w.find(link).exists()).toBe(true)
  })
})

describe('FilterBar, Reset', () => {
  it('«Bring filters back» is not offered once the page has other filters', async () => {
    const w = mount(FilterBar, {
      props: { label: 'events', search: '', filters: [filter('type', { value: ['a'] })] }
    })
    await w.get('[data-test="filter-reset"]').trigger('click')
    await w.setProps({ filters: [filter('type')] })
    await w.setProps({ filters: [filter('status')] })
    expect(w.find('[data-test="filter-restore"]').exists()).toBe(false)
  })

  it('leaves the focus in the bar', async () => {
    const { w } = mountBar([filter('channel', { value: ['a'] })])
    const reset = w.get<HTMLElement>('[data-test="filter-reset"]')
    reset.element.focus()
    await reset.trigger('click')
    await flushPromises()
    expect(w.element.contains(document.activeElement)).toBe(true)
  })
})

describe('useQueryFilters', () => {
  it('writes changes of one tick together and leaves the page’s other keys', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { template: '<div/>' } }]
    })
    await router.push('/?tab=x&queue=mail&queue=sms')
    let api!: ReturnType<typeof useQueryFilters<'queue' | 'status'>>
    mount(
      defineComponent(() => {
        api = useQueryFilters(['queue', 'status'])
        return () => null
      }),
      { global: { plugins: [router] } }
    )
    expect(api.values.value).toEqual({ queue: ['mail', 'sms'], status: [] })

    api.setValues({ queue: [] })
    await api.setValues({ status: ['failed'] })
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'x', status: 'failed' })
  })
})
