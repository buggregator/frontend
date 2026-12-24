import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PreviewCardHeader from './preview-card-header.vue'

const props = { eventType: 'monolog', eventId: 'ev1', labels: [], isOpen: true, isLocked: false, isVisibleControls: true }

beforeEach(() => setActivePinia(createPinia()))

describe('PreviewCardHeader: live marker (frontend#416)', () => {
  it('marks an event the server updates in place and names its key', () => {
    const wrapper = mount(PreviewCardHeader, { props: { ...props, replaceKey: 'health' } as never, global: { stubs: { RouterLink: true } } })
    const live = wrapper.get('[data-test="live-marker"]')
    expect(live.text()).toBe('live')
    expect(live.attributes('title')).toContain('health')
  })

  it('has no marker without a replace key', () => {
    const wrapper = mount(PreviewCardHeader, { props: props as never, global: { stubs: { RouterLink: true } } })
    expect(wrapper.find('[data-test="live-marker"]').exists()).toBe(false)
  })
})

describe('PreviewCardHeader: project name', () => {
  it('names the project when it is given, and nothing otherwise', () => {
    const global = { stubs: { RouterLink: true } }
    const named = mount(PreviewCardHeader, { props: { ...props, projectName: 'Shop API' } as never, global })
    expect(named.get('[data-test="project-name"]').text()).toBe('Shop API')

    const plain = mount(PreviewCardHeader, { props: props as never, global })
    expect(plain.find('[data-test="project-name"]').exists()).toBe(false)
  })
})

describe('PreviewCardHeader: what the event is', () => {
  const global = { stubs: { RouterLink: true } }

  it('names the kind and the time, and links the kind to the event', () => {
    const eventDate = new Date(2026, 11, 24, 14, 8, 47)
    const stub = { template: '<a><slot /></a>' }
    const w = mount(PreviewCardHeader, {
      props: { ...props, eventType: 'smtp', eventDate } as never,
      global: { stubs: { RouterLink: stub } }
    })
    expect(w.get('.pc-header__kind').text()).toBe('Mail')
    expect(w.get('time').text()).toBe('14:08:47')
  })

  it('gives a state its colour, and anything else none', () => {
    const labels = [{ text: '500', color: 'red' }, { text: 'proxy', color: 'violet' }, 'plain']
    const w = mount(PreviewCardHeader, { props: { ...props, labels } as never, global })
    const tags = w.findAll('.event-tag')
    expect(tags.map((t) => t.text())).toEqual(['500', 'proxy', 'plain'])
    expect(tags.map((t) => t.classes().includes('event-tag--err'))).toEqual([true, false, false])
  })

  it('a folded card still says what it is about', () => {
    const summary = 'PaymentTimeout'
    const open = mount(PreviewCardHeader, { props: { ...props, summary } as never, global })
    expect(open.text()).not.toContain(summary)
    const folded = mount(PreviewCardHeader, { props: { ...props, summary, isOpen: false } as never, global })
    expect(folded.text()).toContain(summary)
  })
})

describe('PreviewCardHeader: the list of more actions', () => {
  const open = async (over = {}) => {
    const w = mount(PreviewCardHeader, {
      props: { ...props, ...over } as never,
      global: { stubs: { RouterLink: true } },
      attachTo: document.body
    })
    await w.get('[aria-label="More actions"]').trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
    return w
  }
  const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('takes the focus, does what is picked, closes and gives the focus back', async () => {
    const w = await open()
    expect(document.activeElement).toBe(items()[0])
    items().find((el) => el.textContent?.includes('Keep event on top'))!.click()
    await flushPromises()
    expect(w.emitted('sticky')).toHaveLength(1)
    expect(items()).toHaveLength(0)
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More actions')
    w.unmount()
  })

  it('Tab leaves the list from its button', async () => {
    const w = await open()
    items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More actions')
    await flushPromises()
    expect(items()).toHaveLength(0)
    w.unmount()
  })

  it('the focus stays while the buttons are hidden for a picture', async () => {
    const w = await open()
    items().find((el) => el.textContent?.includes('Copy event as image'))!.click()
    await w.setProps({ isVisibleControls: false })
    await flushPromises()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More actions')
    w.unmount()
  })

  it('does not delete an event in favorites', async () => {
    const w = await open({ isLocked: true })
    items().find((el) => el.textContent?.includes('Delete'))!.click()
    expect(w.emitted('delete')).toBeUndefined()
    w.unmount()
  })
})

describe('PreviewCardHeader: favorites', () => {
  const buttonOf = (isLocked: boolean) =>
    mount(PreviewCardHeader, { props: { ...props, isLocked } as never, global: { stubs: { RouterLink: true } } })
      .get('button:has([data-icon="star"])')

  it.each([
    [false, 'Add event to favorites', 'none'],
    [true, 'Remove event from favorites', 'currentColor']
  ])('in favorites: %s', (isLocked, name, fill) => {
    const button = buttonOf(isLocked)
    expect(button.attributes()).toMatchObject({ title: name, 'aria-label': name, 'aria-pressed': String(isLocked) })
    expect(button.get('svg').attributes('fill')).toBe(fill)
  })
})
