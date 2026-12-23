import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mockPopoverGeometry, placedAt } from '@/shared/mocks/popover-geometry'
import { reloadSentryFilters, useSentryFilters } from '../../lib/use-sentry-filters'
import SentryFilterButton from './sentry-filter-button.vue'

const render = (tab: 'exceptions' | 'traces' | 'logs' | 'metrics' = 'exceptions') =>
  mount(SentryFilterButton, { props: { tab }, attachTo: document.body })

// The popover is loaded on first open.
const openPanel = async (wrapper: ReturnType<typeof render>) => {
  await wrapper.get('[data-test="sentry-filter-button"]').trigger('click')
  await vi.waitFor(() => wrapper.get('[data-test="sentry-filter-panel"]'))
  await flushPromises()
}

describe('SentryFilterButton', () => {
  beforeEach(() => {
    window.localStorage.clear()
    reloadSentryFilters()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('opens a dialog with the tab’s groups; focus lands on the checked option', async () => {
    const wrapper = render('exceptions')
    const btn = wrapper.get('[data-test="sentry-filter-button"]')
    expect(btn.attributes('aria-expanded')).toBe('false')
    expect(btn.attributes('aria-label')).toBe('Filters for Exceptions')

    await openPanel(wrapper)

    const panel = wrapper.get('[data-test="sentry-filter-panel"]')
    expect(panel.attributes('role')).toBe('dialog')
    expect(btn.attributes('aria-expanded')).toBe('true')
    // The view is a row of tabs under the header now (#6543): only filters here.
    expect(panel.findAll('[role="radiogroup"]')).toHaveLength(1)
    expect(panel.find('[data-value="grouped"]').exists()).toBe(false)
    expect(document.activeElement?.textContent).toContain('All levels')
  })

  it('a choice applies at once and shows in the badge; the view does not count', async () => {
    useSentryFilters().exceptionsView = 'grouped'
    const wrapper = render('exceptions')
    await openPanel(wrapper)
    expect(wrapper.find('[data-test="sentry-filter-badge"]').exists()).toBe(false)

    await wrapper.get('[data-value="error"]').trigger('click')
    expect(useSentryFilters().exceptionsLevel).toBe('error')
    expect(wrapper.get('[data-test="sentry-filter-badge"]').text()).toBe('1')
    expect(wrapper.get('[data-test="sentry-filter-button"]').attributes('aria-label')).toBe(
      'Filters for Exceptions, 1 on'
    )
  })

  it('arrow keys move and select inside a group', async () => {
    const wrapper = render('logs')
    await openPanel(wrapper)
    await wrapper.get('[aria-checked="true"]').trigger('keydown', { key: 'ArrowDown' })
    await nextTick()

    expect(useSentryFilters().logsLevel).toBe('fatal')
    expect(document.activeElement?.getAttribute('data-value')).toBe('fatal')

    await wrapper.get('[aria-checked="true"]').trigger('keydown', { key: 'ArrowUp' })
    await wrapper.get('[aria-checked="true"]').trigger('keydown', { key: 'ArrowUp' })
    expect(useSentryFilters().logsLevel).toBe('debug')
  })

  it('Reset is off on defaults; it clears the filters and keeps the view', async () => {
    const wrapper = render('exceptions')
    await openPanel(wrapper)
    const reset = () => wrapper.get('[data-test="sentry-filter-reset"]')
    expect(reset().attributes('disabled')).toBeDefined()

    useSentryFilters().exceptionsView = 'grouped'
    await wrapper.get('[data-value="fatal"]').trigger('click')
    expect(reset().attributes('disabled')).toBeUndefined()
    await reset().trigger('click')

    expect(useSentryFilters().exceptionsLevel).toBe('')
    expect(useSentryFilters().exceptionsView).toBe('grouped')
  })

  it('Esc closes and gives focus back to the button', async () => {
    const wrapper = render('traces')
    const btn = wrapper.get('[data-test="sentry-filter-button"]')
    await openPanel(wrapper)
    await wrapper.get('[aria-checked="true"]').trigger('keydown', { key: 'Escape' })

    expect(wrapper.find('[data-test="sentry-filter-panel"]').exists()).toBe(false)
    expect(document.activeElement).toBe(btn.element)
  })

  // #11892: the button moved to the left of the page and the panel, pinned to
  // its right side, went under the menu and out of the window.
  it.each([
    [768, 76],
    [1024, 84],
    [1280, 84],
    [1280, 244],
    [1280, 1240]
  ])('at %i px, with the button at %i px, the panel is whole inside the window', async (width, left) => {
    mockPopoverGeometry({
      window: [width, 800],
      anchor: ['.sentry-filter', { left, top: 57, width: 28, height: 28 }],
      panel: ['.sentry-filter__panel', [288, 411]]
    })
    const wrapper = render('logs')
    await openPanel(wrapper)

    const at = placedAt(wrapper.get('[data-test="sentry-filter-panel"]').element)
    expect(at.left).toBeGreaterThanOrEqual(0)
    expect(at.left + 288).toBeLessThanOrEqual(width)
    expect(at.top).toBeGreaterThanOrEqual(57 + 28)
  })
})
