import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setShell } from '@/shared/lib/shell'
import EventFeed from './event-feed.vue'

vi.mock('../layout-preview-events/layout-preview-events.vue', () => ({
  default: { props: ['title'], template: '<p class="cards">{{ title }} <slot name="empty" /></p>' }
}))

const feed = () => mount(EventFeed, { props: { type: 'sentry', title: 'Errors' } as never, slots: { empty: 'none' } })

describe('EventFeed', () => {
  // In this order: a feed still on screen would ask for the cards.
  afterEach(() => setShell(null))
  enableAutoUnmount(afterEach)

  it('draws the list of the shell at once', () => {
    setShell({ component: { template: '<i/>' }, feed: { props: ['title'], template: '<p class="rows">{{ title }}</p>' } })
    expect(feed().get('.rows').text()).toBe('Errors')
  })

  it('a page whose shell did not load gets the cards, after a sign that they are on the way', async () => {
    const page = feed()
    expect(page.find('[aria-label="Loading events"]').exists()).toBe(true)
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(page.get('.cards').text()).toBe('Errors none')
  })
})
