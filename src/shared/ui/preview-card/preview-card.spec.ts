import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { collapsedCardIds } from './collapsed-cards'
import PreviewCardFooter from './preview-card-footer.vue'
import PreviewCard from './preview-card.vue'

vi.mock('../../lib/use-events', () => ({
  useEvents: () => ({ events: { removeList: vi.fn(), getItem: vi.fn() }, lockedIds: { items: ref([]) } }),
}))

const event = { id: 'ev1', type: 'smtp', labels: [], date: null, origin: null, serverName: '', payload: {} }

const render = () =>
  mount(PreviewCard, {
    props: { event } as never,
    slots: { default: '<p class="body">body</p>' },
    global: {
      stubs: {
        PreviewCardHeader: { template: '<div><button class="toggle" @click="$emit(\'toggle-view\')"/></div>' },
        PreviewCardFooter: true,
      },
    },
  })

describe('PreviewCard', () => {
  // The virtual feed unmounts cards that scroll away; a collapsed card came
  // back expanded.
  it('stays collapsed after it is unmounted and mounted again', async () => {
    const first = render()
    expect(first.find('.body').exists()).toBe(true)
    await first.get('.toggle').trigger('click')
    expect(first.find('.body').exists()).toBe(false)
    first.unmount()

    const again = render()
    expect(again.find('.body').exists()).toBe(false)
    await again.get('.toggle').trigger('click')
    expect(again.find('.body').exists()).toBe(true)
  })

  // #12616: at 390 px a folded card said only its type and the time.
  it('says its title under the head when it is folded', async () => {
    collapsedCardIds.value.clear()
    const wrapper = mount(PreviewCard, {
      props: { event, title: 'Order 1024 paid' } as never,
      global: { stubs: { PreviewCardHeader: { template: '<button class="toggle" @click="$emit(\'toggle-view\')"/>' }, PreviewCardFooter: true, RouterLink: true } },
    })
    expect(wrapper.find('.preview-card__folded').exists()).toBe(false)
    await wrapper.get('.toggle').trigger('click')
    expect(wrapper.get('.preview-card__folded').text()).toBe('Order 1024 paid')
    // Ray and SMS have no title of their own.
    await wrapper.setProps({ title: '', summary: 'Order::find(1024)' } as never)
    expect(wrapper.get('.preview-card__folded').text()).toBe('Order::find(1024)')
    collapsedCardIds.value.clear()
  })

  // /mcp/:id belongs to the server: a reload there was a 404 (#15232).
  it('the title and the kind of an MCP failure lead to a page of ours', () => {
    const RouterLink = { props: ['to'], template: '<a :data-to="to.name"><slot /></a>' }
    const wrapper = mount(PreviewCard, {
      props: { event: { ...event, type: 'mcp' }, title: 'pay_order: Payment failed' } as never,
      global: { plugins: [createPinia()], stubs: { RouterLink, PreviewCardFooter: true } },
    })
    const names = wrapper.findAll('[data-to]').map((a) => a.attributes('data-to'))
    expect(names.length).toBeGreaterThan(1)
    expect([...new Set(names)]).toEqual(['mcp-event'])
  })

  // Audit 5.12: a Sentry message without an environment showed «env null».
  it('passes no empty origin value to the footer', () => {
    const wrapper = mount(PreviewCard, {
      props: { event: { ...event, origin: { environment: null, logger: undefined, release: '', host: 'web-1' } } } as never,
      global: { stubs: { PreviewCardHeader: true, PreviewCardFooter: true } },
    })
    expect(wrapper.findComponent(PreviewCardFooter).props('originConfig')).toEqual({ host: 'web-1' })
  })
})
