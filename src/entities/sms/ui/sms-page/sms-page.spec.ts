import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore } from '@/shared/stores'
import { normalizeSmsEvent } from '../../lib/normalize-sms-event'
import type { SmsPayload } from '../../types'
import SmsPage from './sms-page.vue'

const NOW = new Date(2026, 11, 23, 18, 21).getTime() / 1000

const event = (uuid: string, payload: Partial<SmsPayload> = {}, before = 0) => ({
  uuid,
  type: 'sms',
  project: null,
  timestamp: NOW - before,
  payload: { from: 'AcmeBank', to: '+4175550102', message: 'Enter the code 730518.', gateway: 'vonage', ...payload }
})

const answer = (data: unknown, ok = true) =>
  ({ ok, status: ok ? 200 : 500, json: () => Promise.resolve({ data, meta: { limit: 100 } }) }) as Response

let wrapper: ReturnType<typeof open>
const open = (sms = event('now')) =>
  mount(SmsPage, {
    props: { event: normalizeSmsEvent(sms) },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })

const at = (test: string) => wrapper.find(`[data-test="${test}"]`)

describe('SmsPage', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer([])))
  })

  afterEach(() => {
    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('shows the SMS in the three places at once, before the list answers', () => {
    wrapper = open()
    for (const place of ['sms-notification', 'sms-list', 'sms-thread']) {
      expect(at(place).text()).toContain('Enter the code 730518.')
    }
    expect(at('sms-thread-caption').text()).toBe('')
  })

  it('switches the phone and the state of the notification, and remembers both', async () => {
    wrapper = open()
    await at('sms-notification-locked').trigger('click')
    expect(at('sms-notification').text()).toContain('Text Message')
    await at('sms-phone-android').trigger('click')
    expect(at('sms-notification').text()).toContain('Sensitive notification content hidden')
    expect(at('sms-thread').text()).toContain('You can’t reply to this sender')
    wrapper.unmount()

    wrapper = open()
    expect(at('sms-notification').text()).toContain('Sensitive notification content hidden')
    await at('sms-notification-full').trigger('click')
    expect(at('sms-notification').text()).toContain('Copy 730518')
  })

  it('changes the theme of the phone alone', async () => {
    wrapper = open()
    const dark = () => at('sms-thread').find('.phone-theme--dark').exists()
    const before = dark()
    await at('sms-phone-theme').trigger('click')
    expect(dark()).toBe(!before)
  })

  it('fills the list and the thread with SMS to exactly this number', async () => {
    vi.mocked(fetch).mockResolvedValue(
      answer([
        event('now'),
        event('older', { message: 'Welcome' }, 60),
        event('shop', { from: 'AcmeShop', message: 'Parcel' }, 120),
        event('other', { to: '+41755501029', message: 'Not mine' }, 30)
      ])
    )
    wrapper = open()
    await flushPromises()

    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]), 'http://localhost')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ type: 'sms', window: 'all', limit: '500' })
    expect(wrapper.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toEqual(['/sms/shop'])
    expect(wrapper.findAll('[data-test="phone-bubble"]').map((b) => b.text())).toEqual(['Welcome', 'Enter the code 730518.'])
    expect(at('sms-thread-caption').text()).toBe('1 earlier SMS in the same thread.')
    expect(wrapper.text()).not.toContain('Not mine')
  })

  it.each(['*', 'default'])('asks for the project of the SMS, with «%s» in the header', async (header) => {
    useEventsStore().setActiveProjectKey(header)
    wrapper = open({ ...event('now'), project: 'shop' as never })
    await flushPromises()
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]), 'http://localhost')
    expect(url.searchParams.get('project')).toBe('shop')
  })

  it('draws the phone of the first of several recipients, with every SMS to that number', async () => {
    vi.mocked(fetch).mockResolvedValue(
      answer([
        event('alone', { to: '+111', message: 'Alone' }, 60),
        event('group', { to: '+333, +111', message: 'Group' }, 90),
        event('second', { to: '+222', message: 'Second only' }, 30)
      ])
    )
    wrapper = open(event('now', { to: '+111, +222' }))
    await flushPromises()
    expect(wrapper.text()).toContain('On the phone of +111, the first of 2 recipients')
    expect(wrapper.findAll('[data-test="phone-bubble"]').map((b) => b.text())).toEqual(['Group', 'Alone', 'Enter the code 730518.'])
  })

  it('keeps the SMS when the list fails, and says so', async () => {
    vi.mocked(fetch).mockResolvedValue(answer(null, false))
    wrapper = open()
    await flushPromises()
    expect(at('sms-list').text()).toContain('730518')
    expect(at('sms-thread-caption').text()).toBe('Could not load earlier SMS.')
  })

  it('says that one letter makes the SMS dearer, and shows each part', () => {
    wrapper = open(event('now', { message: `Can’t ${'a'.repeat(140)}` }))
    expect(at('sms-saving').text()).toBe('3 parts cost three times one SMS. Without ’ the same text fits in one.')
    expect(wrapper.findAll('.sms-text__start').map((s) => s.text())).toEqual(['part 2', 'part 3'])
  })

  it('says what is missing and draws an empty phone', () => {
    wrapper = open(event('now', { from: '', message: '', gateway: 'twilio', warnings: ['From|MessagingServiceSid', 'Body'] }))
    expect(at('sms-missing').text()).toContain('Twilio would refuse this SMS.')
    expect(at('sms-missing').text()).toContain('From or MessagingServiceSid')
    expect(at('sms-notification').text()).toContain('The app sent no text')
    expect(at('sms-fact-sender').text()).toContain('Missing')
  })

  it('names the Messaging Service that picks the sender', () => {
    const from = 'MG9752274e9e519418a7406176694466fa'
    wrapper = open(event('now', { from, gateway: 'twilio' }))
    expect(at('sms-fact-sender').text()).toContain(from)
  })

  it('lists several unfilled variables without a space before the comma', () => {
    wrapper = open(event('now', { message: 'Hi {{ name }}, order :order_id' }))
    expect(at('sms-unfilled').text()).toContain('{{ name }}, :order_id.')
  })

  it('never renders the text as HTML, and links only in «Open»', () => {
    const message = '<img src=x onerror=alert(1)> <a href="https://evil.example">x</a> {{ name }}'
    wrapper = open(event('now', { message, from: '<b>x</b>' }))
    expect(wrapper.find('img').exists()).toBe(false)
    expect(at('sms-text').element.textContent).toBe(message)
    expect(at('sms-unfilled').text()).toContain('{{ name }}')
    const links = wrapper.findAll('a[href]')
    expect(links).toHaveLength(1)
    expect(links[0].attributes()).toMatchObject({ href: 'https://evil.example', target: '_blank' })
    expect(links[0].attributes('rel')).toContain('noopener')
  })
})
