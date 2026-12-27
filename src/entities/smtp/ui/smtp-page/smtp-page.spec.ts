import { config, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSmtp } from '../../lib'
import {
  smtpAmpMock,
  smtpAttemptMock,
  smtpCancelMock,
  smtpInviteMock,
  smtpRejectedDataMock,
  smtpWatchMock,
  smtpWelcomeMock
} from '../../mocks'
import SmtpPage from './smtp-page.vue'

const { normalizeSmtpEvent } = useSmtp()

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })
config.global.plugins = [router]

// Node 25+ has its own global `localStorage` that hides jsdom's and has no
// working `getItem`, so the page's stores get a small in-memory one.
const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

describe('SmtpPage: HTML preview', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[]}'))))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // A captured email is untrusted: its scripts must not run in the app's
  // origin, where they could call the API with the user's token.
  it('renders the email HTML in a sandboxed frame without scripts or same-origin', () => {
    const wrapper = mount(SmtpPage, {
      props: { event: normalizeSmtpEvent(smtpWelcomeMock) },
      attachTo: document.body,
    })

    const frame = wrapper.find('iframe')
    expect(frame.exists()).toBe(true)

    const sandbox = frame.attributes('sandbox')
    expect(sandbox).toBeDefined()
    expect(sandbox).not.toContain('allow-scripts')
    expect(sandbox).not.toContain('allow-same-origin')
    expect(frame.attributes('srcdoc')).toContain('<base target="_blank">')

    wrapper.unmount()
  })

  // Audit 5.18: an email without a Message-ID showed an empty «Message ID» row.
  it('hides the Message ID row when the email has none', () => {
    const event = normalizeSmtpEvent({ ...smtpWelcomeMock, payload: { ...smtpWelcomeMock.payload, id: '' } })
    const wrapper = mount(SmtpPage, { props: { event } })
    expect(wrapper.text()).not.toContain('Message ID')

    const withId = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpWelcomeMock) } })
    expect(withId.text()).toContain('Message ID')
  })

  it('names everyone in Bcc, which comes as plain addresses', () => {
    const event = structuredClone(smtpWelcomeMock)
    Object.assign(event.payload, { bcc: ['audit@x.test', 'boss@x.test'], reply_to: [{ name: 'Help Desk', email: 'help@x.test' }] })
    const side = mount(SmtpPage, { props: { event: normalizeSmtpEvent(event) } }).get('aside').text()
    expect(side).toContain('audit@x.test, boss@x.test')
    expect(side).toContain('Help Desk <help@x.test>')
  })

  it('the body views are a tablist of the shared Tabs, HTML preview first (#6737 A)', async () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpWelcomeMock) } })
    const list = wrapper.get('[role="tablist"]')
    expect(list.attributes('aria-label')).toBe('Email body')
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['HTML Preview', 'Text', 'HTML Source', 'Raw'])
    expect(wrapper.find('iframe').exists()).toBe(true)
    await tabs[3].trigger('click')
    expect(wrapper.get('iframe').isVisible()).toBe(false)
    expect(wrapper.get('[role="tabpanel"]').attributes('aria-labelledby')).toBe(tabs[3].attributes('id'))
  })

  // The HTML preview stays mounted: the frame does not reload on a tab switch.
  it('keeps the same HTML frame across tab switches', async () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpWelcomeMock) }, attachTo: document.body })
    const frame = wrapper.get('iframe').element
    const tabs = wrapper.findAll('[role="tab"]')
    await tabs[3].trigger('click')
    await tabs[0].trigger('click')
    expect(wrapper.get('iframe').element).toBe(frame)
    expect(wrapper.get('iframe').isVisible()).toBe(true)
    wrapper.unmount()
  })
})

// #6829: other versions of the body (Apple Watch, AMP, calendar) and the invite.
describe('SmtpPage: other parts and the invite', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[]}'))))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const tabNames = (wrapper: ReturnType<typeof mount>) => 
    wrapper.findAll('[role="tab"]').filter((t) => !t.element.closest('[data-test="smtp-relay-setup"]')).map((t) => t.text())
  // The invite card and the part view are async components: wait for their chunks, then for the render.
  const settle = async () => {
    await vi.dynamicImportSettled()
    await flushPromises()
  }

  it('an Apple Watch part is a tab before Raw, with a Watch badge', () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpWatchMock) } })
    expect(tabNames(wrapper).slice(-2)).toEqual(['Apple Watch', 'Raw'])
    expect(wrapper.findAll('[data-test="smtp-part-badge"]').map((b) => b.text())).toEqual(['Watch'])
  })

  // AMP is untrusted HTML with scripts: the same sandbox as the main HTML.
  it('the AMP tab shows the part in a sandboxed frame without scripts', async () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpAmpMock) }, attachTo: document.body })
    const amp = wrapper.findAll('[role="tab"]').find((t) => t.text() === 'AMP')!
    await amp.trigger('click')
    await settle()

    const frame = wrapper.get('iframe[title="AMP preview"]')
    expect(frame.isVisible()).toBe(true)
    expect(frame.attributes('sandbox')).not.toContain('allow-scripts')
    expect(frame.attributes('srcdoc')).toContain(smtpAmpMock.payload.parts[0].content)
    expect(wrapper.text()).toContain('AMP scripts do not run here')
    wrapper.unmount()
  })

  it('an invite shows a card: what, when, where, who, and a Calendar tab with the source', async () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpInviteMock) } })
    await settle()
    const card = wrapper.get('.smtp-invite')
    expect(card.text()).toContain('Invitation')
    expect(card.text()).toContain('Release sync')
    expect(card.text()).toContain('Room 4; floor 2')
    expect(card.get('[data-test="invite-when"]').text()).toMatch(/1 Dec 2026/)
    expect(tabNames(wrapper)).toContain('Calendar')
    expect(wrapper.findAll('[data-test="smtp-part-badge"]').map((b) => b.text())).toEqual(['Invite'])
  })

  it('a cancelled invite is marked cancelled, its time in the sender zone', async () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpCancelMock) } })
    await settle()
    const card = wrapper.get('.smtp-invite')
    expect(card.classes()).toContain('smtp-invite--cancelled')
    expect(card.text()).toContain('Cancelled')
    expect(card.get('[data-test="invite-when"]').text()).toContain('14:00 – 15:00 (W. Europe Standard Time)')
  })

  it('an ordinary email has no invite card, no badges and the old tabs', () => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(smtpWelcomeMock) } })
    expect(wrapper.find('.smtp-invite').exists()).toBe(false)
    expect(wrapper.find('[data-test="smtp-part-badge"]').exists()).toBe(false)
    expect(tabNames(wrapper)).toEqual(['HTML Preview', 'Text', 'HTML Source', 'Raw'])
  })
})

// #531: what an SMTP mock rule answered, and a rule made from the mail.
describe('SmtpPage: server reply and rule from mail', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"data":[]}'))))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // The server reply and the label are async components: wait for them.
  const mountPage = async (mock: Parameters<typeof normalizeSmtpEvent>[0]) => {
    const wrapper = mount(SmtpPage, { props: { event: normalizeSmtpEvent(mock) } })
    await vi.dynamicImportSettled()
    await flushPromises()
    return wrapper
  }

  it('a refused mail: the mark, the reply with its meaning, the rule and the dialogue', async () => {
    const wrapper = await mountPage(smtpRejectedDataMock)
    expect(wrapper.get('[data-test="smtp-refused-note"]').text()).toContain('Refused: 451, at DATA')
    expect(wrapper.get('[data-test="smtp-reject-label"]').text()).toContain('rejected 451 · DATA')
    const block = wrapper.get('[data-test="smtp-server-reply"]')
    expect(block.text()).toContain('451 4.3.0 Try again later')
    expect(block.text()).toContain('4xx = temporary')
        expect(block.get('[data-test="smtp-talk"] .smtp-talk__line--hit').text()).toContain('451 4.3.0 Try again later')
    const open = wrapper.findAll('aside a').find((a) => a.text() === 'flaky-relay')!
    expect(open.attributes('href')).toBe('/smtp/rules?rule=rule-flaky')
  })

  it('«Make a rule» opens the Rules tab with the mail’s sender and recipient', async () => {
    const wrapper = await mountPage(smtpRejectedDataMock)
    const href = wrapper.get('[data-test="smtp-rule-from-mail"]').attributes('href')!
    const url = new URL(href, 'http://x')
    expect(url.pathname).toBe('/smtp/rules')
    expect(url.searchParams.get('from_mail')).toBe(smtpRejectedDataMock.uuid)
    expect(url.searchParams.get('from')).toBe(smtpRejectedDataMock.payload.from?.[0].email)
    expect(url.searchParams.get('to')).toBe(smtpRejectedDataMock.payload.to?.[0].email)
  })

  it('an ordinary mail: no reply block, the rule link sits in the head', async () => {
    const wrapper = await mountPage(smtpWelcomeMock)
    expect(wrapper.find('[data-test="smtp-server-reply"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="smtp-rule-from-mail"]').text()).toBe('Make a rule')
  })

  it('an attempt without a body: no relay button, the subject says so', async () => {
    const wrapper = await mountPage(smtpAttemptMock)
    expect(wrapper.get('h2').text()).toMatch(/^Attempt to \S+@/)
    expect(wrapper.find('[data-test="smtp-release-open"]').exists()).toBe(false)
    expect(wrapper.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Server answer'])
    expect(wrapper.get('[data-test="smtp-refused-note"]').text()).toContain('The mail itself never came')
  })

  it('no checks for an attempt: its text never came, nothing can be missing in it', async () => {
    const attempt = await mountPage(smtpAttemptMock)
    expect(attempt.text()).not.toContain('Deliverability')
    expect(attempt.text()).not.toMatch(/Missing (Date|Message-ID|MIME-Version)/)
    // Refused at DATA: the mail was received, so its checks stay.
    const received = await mountPage(smtpRejectedDataMock)
    expect(received.text()).toContain('Deliverability')
  })
})
