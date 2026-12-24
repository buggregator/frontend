import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import EventRow from './event-row.vue'

const summary = { kind: 'Error', title: 'PaymentTimeout', line: 'No answer', state: 'fatal', tone: 'err' as const, code: 'throw $e;' }
const row = (props = {}) =>
  mount(EventRow, {
    props: { type: 'sentry', to: '/sentry/1', summary, ...props },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })

describe('EventRow', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('is a link named by the kind and the title, with the state in words', () => {
    const wrapper = row({ hot: true })
    const link = wrapper.getComponent(RouterLinkStub)
    expect(link.props('to')).toBe('/sentry/1')
    expect(link.text()).toBe('Error, not opened yet: PaymentTimeout')
    expect(wrapper.get('.event-row__state').text()).toBe('fatal')
  })

  it('says how many equal ones it stands for, one has no number', () => {
    expect(row({ count: 1204 }).get('[data-test="event-row-count"]').text()).toContain('1,204')
    expect(row().find('[data-test="event-row-count"]').exists()).toBe(false)
  })

  it('marks the open one for a screen reader too', () => {
    expect(row({ selected: true }).get('a').attributes('aria-current')).toBe('true')
    expect(row().get('a').attributes('aria-current')).toBeUndefined()
  })

  it('shows the code only where it is asked', () => {
    expect(row().text()).not.toContain('throw $e;')
    expect(row({ withCode: true }).text()).toContain('throw $e;')
  })
})
