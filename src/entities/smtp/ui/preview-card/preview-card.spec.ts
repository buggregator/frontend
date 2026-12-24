import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { ServerEvent } from '@/shared/types'
import { useSmtp } from '../../lib'
import {
  smtpAttemptMock,
  smtpCancelMock,
  smtpDroppedMock,
  smtpInviteMock,
  smtpPartialMock,
  smtpRejectedDataMock,
  smtpWatchMock,
  smtpWelcomeMock
} from '../../mocks'
import type { SMTP } from '../../types'
import PreviewCard from './preview-card.vue'

const { normalizeSmtpEvent } = useSmtp()

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })

// The list shows the parts the server names in the preview (#6829).
const preview = (mock: ServerEvent<SMTP>): ServerEvent<SMTP> => {
  const { parts, calendar, ...rest } = mock.payload
  return {
    ...mock,
    payload: {
      ...rest,
      ...(parts ? { parts: parts.map(({ type, label }) => ({ type, label })) } : {}),
      ...(calendar ? { calendar: { summary: calendar.summary, method: calendar.method, start: calendar.start, tz: calendar.tz, all_day: calendar.all_day } } : {}),
    },
  }
}

// The frame, bare: what the card gives it.
const frame = {
  props: ['event', 'title'],
  template: `<div>
    <i v-for="label in event.labels" :key="label" class="label">{{ label }}</i>
    <h2>{{ title }}</h2><p class="sub"><slot name="subtitle" /></p><slot />
  </div>`
}
const labels = (card: ReturnType<typeof mountCard>) => card.findAll('.label').map((l) => l.text())

const mountCard = (mock: ServerEvent<SMTP>) =>
  mount(PreviewCard, {
    props: { event: normalizeSmtpEvent(preview(mock)) },
    global: { plugins: [router], stubs: { PreviewCard: frame } },
  })

// The reject parts are async components (#531): wait for their chunks.
const mountSettled = async (mock: ServerEvent<SMTP>) => {
  const card = mountCard(mock)
  await vi.dynamicImportSettled()
  await flushPromises()
  return card
}

describe('SMTP preview card: parts and invite (#6829)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('an invite: badge and one line with what and when', () => {
    const card = mountCard(smtpInviteMock)
    expect(labels(card)).toContain('Invite')
    expect(card.get('[data-test="smtp-list-invite"]').text()).toMatch(/^Release sync · .*1 Dec 2026/)
  })

  it('a cancelled invite is struck out', () => {
    const card = mountCard(smtpCancelMock)
    expect(labels(card)).toContain('Cancelled')
    expect(card.get('[data-test="smtp-list-invite"]').classes()).toContain('smtp-card__invite--cancelled')
  })

  it('an Apple Watch version: Watch badge, no invite line', () => {
    const card = mountCard(smtpWatchMock)
    expect(labels(card)).toContain('Watch')
    expect(card.find('[data-test="smtp-list-invite"]').exists()).toBe(false)
  })

  it('an ordinary email: no new marks', () => {
    const card = mountCard(smtpWelcomeMock)
    expect(labels(card)).toEqual(['multipart'])
  })
})

describe('SMTP preview card: mails an SMTP rule answered (#531)', async () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('refused after DATA: red mark, the reply and the rule', async () => {
    const card = await mountSettled(smtpRejectedDataMock)
    expect(card.get('[data-test="smtp-reject-label"]').text()).toContain('rejected 451 · DATA')
    expect(card.get('[data-test="smtp-reject-label"]').classes()).toContain('smtp-reject-label--rejected')
    const reply = card.get('[data-test="smtp-reject-reply"]').text()
    expect(reply).toContain('Mail received in full, then refused')
    expect(reply).toContain('451 4.3.0 Try again later')
    expect(reply).toContain('rule flaky-relay')
  })

  it('refused at RCPT: a short attempt card without a body', async () => {
    const card = await mountSettled(smtpAttemptMock)
    expect(card.get('[data-test="smtp-reject-label"]').text()).toContain('rejected 452 · RCPT')
    expect(card.get('h2').text()).toMatch(/^Attempt to .+@.+, no mail body$/)
    expect(card.get('[data-test="smtp-reject-reply"]').text()).toContain('Refused before DATA, at RCPT TO')
  })

  it('one recipient of three refused: amber mark, the refused address struck out', async () => {
    const card = await mountSettled(smtpPartialMock)
    const label = card.get('[data-test="smtp-reject-label"]')
    expect(label.text()).toContain('1 of 3 rejected · 452 RCPT')
    expect(label.classes()).toContain('smtp-reject-label--partial')
    expect(card.get('.smtp-note__refused').text()).toBe('kim@full.example.com')
  })

  it('a dropped connection: violet mark, no reply code', async () => {
    const card = await mountSettled(smtpDroppedMock)
    expect(card.get('[data-test="smtp-reject-label"]').classes()).toContain('smtp-reject-label--dropped')
    expect(card.get('[data-test="smtp-reject-reply"]').text()).toContain('the app got no reply')
    expect(card.find('.smtp-note__code').exists()).toBe(false)
  })

  it('an ordinary mail has no mark', async () => {
    expect((await mountSettled(smtpWelcomeMock)).find('[data-test="smtp-reject-label"]').exists()).toBe(false)
  })
})
