import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { SMTPCalendar } from '../../types'
import CalendarDetail from './calendar-detail.vue'

const open = (over: Partial<SMTPCalendar>, look: 'yes' | 'ask' | 'off' = 'ask') =>
  mount(CalendarDetail, { props: { look, calendar: { summary: 'x', ...over } } })

// The invite comes from any mail sent to Buggregator: its URL and LOCATION are
// untrusted. Only http(s) becomes a link; `javascript:` would run in our origin.
describe('CalendarDetail', () => {
  it.each([
    ['url', 'javascript:fetch("/api/events")'],
    ['url', 'data:text/html,<script>1</script>'],
    ['location', 'javascript:alert(1)']
  ])('%s %s is text, not a link', (field, value) => {
    const wrapper = open({ [field]: value })
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.text()).toContain(value)
  })

  it('an https URL is a link that opens a new tab, once', () => {
    const url = 'https://meet.example.com/abc'
    const links = open({ url, location: url }).findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0].attributes('href')).toBe(url)
    expect(links[0].attributes('rel')).toContain('noopener')
  })

  it('says who answered what; the answer buttons are only a picture', () => {
    const wrapper = open({ method: 'REQUEST', attendees: [{ name: 'Anna', email: 'a@x.test', status: 'ACCEPTED' }] }, 'yes')
    expect(wrapper.text()).toContain('Anna')
    expect(wrapper.text()).toContain('Accepted')
    expect(wrapper.get('.cal-detail__go').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('.is-on').text()).toBe('Yes')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('a cancelled event says so and asks nothing', () => {
    const wrapper = open({ method: 'CANCEL' }, 'off')
    expect(wrapper.text()).toContain('Cancelled by the organizer')
    expect(wrapper.text()).not.toContain('Going?')
  })
})
