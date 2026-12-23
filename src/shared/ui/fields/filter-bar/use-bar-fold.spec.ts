import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { foldAt, lastStep } from './use-bar-fold'
import { FilterBar, type BarFilter, type BarPatch } from './index'

beforeAll(() => import('../field-list.vue'))

const filter = (id: string, over: Partial<BarFilter> = {}): BarFilter => ({
  id,
  label: id,
  kind: 'multi',
  value: [],
  options: [{ value: 'a' }, { value: 'b' }, { value: 'c' }],
  ...over
})
const FILTERS = [
  filter('source', { kind: 'source', allCount: 7 }),
  filter('level', { kind: 'choice', value: ['a'] }),
  filter('host'),
  filter('env', { value: ['b'] })
]

describe('foldAt', () => {
  it('the steps add up', () => {
    const { folded, ...none } = foldAt(0, FILTERS)
    expect(Object.values(none).some(Boolean)).toBe(false)
    expect(folded).toEqual([])
    expect(foldAt(3, FILTERS)).toMatchObject({
      noCounts: true,
      sourceField: true,
      viewIcons: true,
      choiceField: false
    })
  })

  it('filters go from the right, those that are off first', () => {
    const at = (step: number, keep?: string) => foldAt(step, FILTERS, keep).folded
    expect(at(5)).toEqual([])
    expect(at(6)).toEqual(['host'])
    expect(at(7)).toEqual(['host', 'source'])
    expect(at(9)).toEqual(['host', 'source', 'env', 'level'])
    // Just picked from «+ Filter»: it stays the longest.
    expect(at(8, 'host')).toEqual(['source', 'env', 'level'])
    expect(foldAt(lastStep(FILTERS), FILTERS).tight).toBe(true)
  })
})

// jsdom has no layout: the line «needs» less with every step.
describe('FilterBar in a line of a given width', () => {
  let need = 0
  let wrapper: ReturnType<typeof render>
  const render = (filters = FILTERS) => {
    const patches: BarPatch[] = []
    const w = mount(
      () =>
        h(
          FilterBar,
          { label: 'logs', filters, search: '', onApply: (p: BarPatch) => patches.push(p) },
          { view: ({ icons }: { icons: boolean }) => h('i', { 'data-icons': String(icons) }) }
        ),
      { attachTo: document.body }
    )
    return Object.assign(w, { patches })
  }
  const settled = async () => {
    await flushPromises()
    for (let i = 0; i < 20; i++) await nextTick()
  }
  const step = () => wrapper.get('[data-test="filter-bar"]').attributes('data-fold')
  const ids = () => wrapper.findAll('.bar-filter').map((f) => f.attributes('data-filter'))

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: false,
      media,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      if (!this.classList.contains('filter-bar__line')) return 0
      return need - 100 * Number(this.closest<HTMLElement>('[data-fold]')?.dataset.fold)
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  })
  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('stops at the first step that fits', async () => {
    need = 900
    wrapper = render()
    await settled()
    expect(step()).toBe('0')
    expect(wrapper.find('[data-filter="source"] .ui-seg__count').text()).toBe('7')
    wrapper.unmount()

    need = 1300
    wrapper = render()
    await settled()
    expect(step()).toBe('3')
    expect(wrapper.find('[data-filter="source"] .ui-seg').exists()).toBe(false)
    expect(wrapper.find('[data-filter="level"] .choice-chips').exists()).toBe(true)
    expect(wrapper.get('[data-icons]').attributes('data-icons')).toBe('true')
  })

  it('the search is wider from 1400 px of the line', async () => {
    const isWide = () => wrapper.get('[data-test="filter-bar"]').classes('filter-bar--wide')
    need = 900
    wrapper = render()
    await settled()
    expect(isWide()).toBe(false)
    wrapper.unmount()

    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1400)
    wrapper = render()
    await settled()
    expect(isWide()).toBe(true)
  })

  it('folded filters that are on are counted and can be reset in «+ Filter»', async () => {
    need = 1900
    wrapper = render()
    await settled()
    expect(ids()).toEqual([])
    const more = wrapper.get('[data-test="filter-more"] button')
    expect(more.text()).toBe('2 more on')

    await more.trigger('click')
    await settled()
    const groups = wrapper.findAll('.field-list__group').map((g) => g.text())
    expect(groups).toEqual(['On now', 'Add a filter'])
    await wrapper.get('[aria-label="Reset env: b"]').trigger('click')
    expect(wrapper.patches).toEqual([{ filters: { env: { value: [], not: [] } } }])
  })

  // The new counts came while the list was open: the line folds anew on close.
  it.each([
    ['Esc: the focus stays on the filter, which is other buttons now', true],
    ['a click elsewhere: the focus stays there', false]
  ])('a list closed by %s', async (_, byKey) => {
    const elsewhere = document.body.appendChild(document.createElement('button'))
    const filters = ref(FILTERS)
    need = 1400
    wrapper = mount(() => h(FilterBar, { label: 'logs', filters: filters.value, search: '' }), {
      attachTo: document.body
    }) as unknown as typeof wrapper
    await settled()
    expect(step()).toBe('4')
    await wrapper.get('[data-filter="level"] button').trigger('click')
    await settled()
    filters.value = FILTERS.map((f) => ({ ...f, allCount: 9 }))
    need = 900
    await settled()
    expect(step()).toBe('4')

    if (byKey) {
      await wrapper.get('.field-list input, .field-list [role="listbox"]').trigger('keydown', { key: 'Escape' })
    } else {
      elsewhere.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      elsewhere.focus()
    }
    await settled()
    expect(step()).toBe('0')
    const focused = document.activeElement
    if (byKey) expect(focused?.closest('[data-filter]')?.getAttribute('data-filter')).toBe('level')
    else expect(focused).toBe(elsewhere)
    elsewhere.remove()
  })

  it('a folded filter picked from «+ Filter» comes back with its values open', async () => {
    need = 1600
    wrapper = render()
    await settled()
    expect(ids()).not.toContain('host')
    await wrapper.get('[data-test="filter-more"] button').trigger('click')
    await settled()
    await wrapper.get('[data-value="host"]').trigger('click')
    await settled()
    expect(ids()).toContain('host')
    expect(wrapper.get('[data-filter="host"] button').attributes('aria-expanded')).toBe('true')
  })
})
