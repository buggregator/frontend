import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore } from '@/shared/stores'
import { RouteName, type ServerEvent } from '@/shared/types'
import { collapsedCardIds } from '@/shared/ui/preview-card/collapsed-cards'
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

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:type/:id', name: RouteName.EventPage, component: { template: '<div/>' } }, { path: '/', component: { template: '<div/>' } }] })

// The list has a preview of a mail, not the mail (#6829, #12726).
const preview = (mock: ServerEvent<SMTP>, more: Partial<SMTP> = {}, event: Partial<ServerEvent<SMTP>> = {}): ServerEvent<SMTP> => {
  const { parts, calendar, text, html, ...rest } = mock.payload
  return {
    ...mock,
    ...event,
    payload: {
      ...rest,
      excerpt: text || undefined,
      has_html: !!html,
      ...(parts ? { parts: parts.map(({ type, label }) => ({ type, label })) } : {}),
      ...(calendar ? { calendar: { summary: calendar.summary, method: calendar.method, start: calendar.start, tz: calendar.tz, all_day: calendar.all_day } } : {}),
      ...more
    } as SMTP
  }
}

const mountCard = async (event: ServerEvent<SMTP>) => {
  const card = mount(PreviewCard, { props: { event: normalizeSmtpEvent(event) }, global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return card
}
type Card = Awaited<ReturnType<typeof mountCard>>
const labels = (card: Card) => card.findAll('.event-tag').map((l) => l.text())
const letter = (card: Card) => card.get('[data-test="mail-letter"]')
const words = (text: string) => text.replace(/\s+/g, ' ').trim()

beforeEach(() => {
  setActivePinia(createPinia())
  collapsedCardIds.value.clear()
})

describe('SMTP preview card: a letter (#12728)', () => {
  const mail = (more: Partial<SMTP> = {}, event = {}) =>
    preview(smtpWelcomeMock as never, {
      from: [{ name: 'Northwind', email: 'orders@northwind.example' }],
      to: [{ name: 'Anna', email: 'anna@example.com' }, { email: 'b@example.com' }],
      subject: 'Your payment did not go through',
      excerpt: 'Hi Anna,\n\nthe bank did not answer.',
      ...more
    }, event)

  it('says who writes to whom, the subject that opens it, and the text in paragraphs', async () => {
    const card = await mountCard(mail())
    expect(words(card.get('.mail-head').text())).toBe('Northwind orders@northwind.example to Anna anna@example.com +1')
    expect(card.get('h2 a').attributes('href')).toBe(`/smtp/${smtpWelcomeMock.uuid}`)
    expect(card.findAll('.mail-letter__text p').map((p) => p.text())).toEqual(['Hi Anna,', 'the bank did not answer.'])
    expect(card.find('.code-copy').exists()).toBe(false)
  })

  it('has the stamp of its project', async () => {
    const stamp = async (project: string | null) => (await mountCard(mail({}, { project }))).get('[role=img]').attributes('aria-label')
    expect(await stamp('storefront')).toBe('Project storefront')
    expect(await stamp(null)).toBe('Project default')
  })

  it('names two files, the others are a number', async () => {
    const files = async (attachments: SMTP['attachments']) => (await mountCard(mail({ attachments }))).findAll('.mail-files li').map((f) => f.text())
    expect(await files({ count: 7, names: ['a.pdf', 'b.png', 'c.zip', 'd', 'e'] })).toEqual(['a.pdf', 'b.png', '+5 more'])
    expect(await files({ count: 1, names: ['a.pdf'] })).toEqual(['a.pdf'])
    expect(await files({ count: 3 })).toEqual(['3 files'])
    expect(await files(undefined)).toEqual([])
  })

  it('offers its code', async () => {
    const card = await mountCard(mail({ subject: 'Your sign-in code', excerpt: 'Hi,\n\n730415 works for ten minutes. © 2026' }))
    expect(card.get('.code-copy').text()).toBe('730415')
    expect(card.get('.message-text__code').text()).toBe('730415')
  })

  it('says why there is no text; an older server says nothing', async () => {
    const none = async (more: Partial<SMTP>) => {
      const card = await mountCard(mail({ excerpt: undefined, ...more }))
      return card.find('.mail-letter__none').exists() ? card.get('.mail-letter__none').text() : ''
    }
    expect(await none({ has_html: true })).toBe('No text in this mail, only HTML.')
    expect(await none({ has_html: false })).toBe('No text in this mail.')
    expect(await none({ has_html: undefined })).toBe('')
    expect(labels(await mountCard(mail({ excerpt: undefined, has_html: true })))).toEqual(['HTML'])
  })

  it('folded: the subject and the text in one line', async () => {
    collapsedCardIds.value.add(smtpWelcomeMock.uuid)
    const card = await mountCard(mail())
    expect(words(card.get('.pc-header__summary').text())).toBe('Your payment did not go through Hi Anna, the bank did not answer.')
    expect(words(card.get('.preview-card__folded').text())).toBe('Your payment did not go through Hi Anna, the bank did not answer.')
  })

  describe('in a search', () => {
    const FAR = `Hi Anna,\n\n${'The bank did not answer. '.repeat(10)}We finish it by hand.`
    const search = async (query: string, more: Partial<SMTP> = {}, event = {}) => {
      useEventsStore().searchQuery = query
      return mountCard(mail(more, event))
    }

    it('starts the text at a far hit and marks it', async () => {
      const card = await search('by hand', { excerpt: FAR })
      expect(card.get('.mail-letter__text').text()).toBe('… We finish it by hand.')
      expect(card.get('mark').text()).toBe('by hand')
    })

    it('a hit in a recipient behind «+1» is not in the letter; one in the text is, whatever a file behind «+1 more» is called', async () => {
      const further = async (query: string, more: Partial<SMTP> = {}) =>
        (await search(query, more, { searchable_text: 'Your payment Northwind Anna anna@example.com b@example.com the bank did not answer. Regards, warehouse 7' }))
          .text().includes('Found further in the letter')
      expect(await further('b@example')).toBe(false)
      expect(await further('warehouse', { attachments: { count: 3, names: ['a.pdf', 'b.pdf', 'warehouse.pdf'] } })).toBe(true)
    })

    it('says that the hit is further in the letter, and only then', async () => {
      const further = async (query: string) => {
        const card = await search(query, {}, { searchable_text: 'Your payment Northwind the bank did not answer. Regards, warehouse 7' })
        const link = card.findAll('a').find((a) => a.text() === 'Found further in the letter')
        return link?.attributes('href')
      }
      expect(await further('warehouse 7')).toBe(`/smtp/${smtpWelcomeMock.uuid}`)
      expect(await further('did not')).toBeUndefined()
      expect(await further('nowhere')).toBeUndefined()
      expect(await further('')).toBeUndefined()
    })
  })
})

describe('SMTP preview card: parts and invite (#6829)', () => {
  it('an invite: badge, the leaf of the calendar, what and when', async () => {
    const card = await mountCard(preview(smtpInviteMock as never))
    expect(labels(card)).toContain('Invite')
    const invite = card.get('[data-test="smtp-list-invite"]')
    expect(words(invite.text())).toMatch(/^Dec ?1 ?Release sync ?Tue, 1 Dec 2026/)
    expect(invite.find('s').exists()).toBe(false)
  })

  it('a cancelled invite is struck out', async () => {
    const card = await mountCard(preview(smtpCancelMock as never))
    expect(labels(card)).toContain('Cancelled')
    expect(card.get('[data-test="smtp-list-invite"] s').text()).toMatch(/2026/)
    expect(card.get('[data-test="smtp-list-invite"]').text()).toMatch(/cancelled$/)
  })

  it('an invitation without a text needs no excuse', async () => {
    const card = await mountCard(preview(smtpInviteMock as never, { excerpt: undefined }))
    expect(card.find('.mail-letter__none').exists()).toBe(false)
  })

  it('an Apple Watch version: Watch badge, no invite', async () => {
    const card = await mountCard(preview(smtpWatchMock as never))
    expect(labels(card)).toEqual(['Watch'])
    expect(card.find('[data-test="smtp-list-invite"]').exists()).toBe(false)
  })
})

describe('SMTP preview card: mails an SMTP rule answered (#531)', () => {
  const mark = (card: Card) => card.get('[data-test="mail-mark"]')

  it('refused after DATA: a red mark in place of the stamp, the reply and the rule beside', async () => {
    const card = await mountCard(preview(smtpRejectedDataMock))
    expect(words(mark(card).text())).toBe('rejected 451 · DATA')
    expect(mark(card).classes()).toContain('mail-head__mark--rejected')
    expect(card.find('[role=img]').exists()).toBe(false)
    const reply = card.get('[data-test="smtp-reject-reply"]').text()
    expect(reply).toContain('Mail received in full, then refused')
    expect(reply).toContain('451 4.3.0 Try again later')
    expect(reply).toContain('rule flaky-relay')
  })

  it('refused at RCPT: an attempt without a letter', async () => {
    const card = await mountCard(preview(smtpAttemptMock))
    expect(words(mark(card).text())).toBe('rejected 452 · RCPT')
    expect(card.get('h2').text()).toBe('Attempt to sam@full.example.com')
    expect(letter(card).text()).toContain('Stopped before the letter itself was sent.')
    expect(card.get('[data-test="smtp-reject-reply"]').text()).toContain('Refused before DATA, at RCPT TO')
  })

  it('one recipient of three refused: amber mark, the refused address struck out', async () => {
    const card = await mountCard(preview(smtpPartialMock))
    expect(words(mark(card).text())).toBe('1 of 3 rejected 452 · RCPT')
    expect(mark(card).classes()).toContain('mail-head__mark--partial')
    expect(card.get('.smtp-note__refused').text()).toBe('kim@full.example.com')
  })

  it('a dropped connection: violet mark, no reply code', async () => {
    const card = await mountCard(preview(smtpDroppedMock))
    expect(mark(card).classes()).toContain('mail-head__mark--dropped')
    expect(card.get('[data-test="smtp-reject-reply"]').text()).toContain('the app got no reply')
    expect(card.find('.smtp-note__code').exists()).toBe(false)
  })

  it('folded, it says so first', async () => {
    collapsedCardIds.value.add(smtpRejectedDataMock.uuid)
    expect(words((await mountCard(preview(smtpRejectedDataMock))).get('.preview-card__folded').text())).toMatch(/^rejected Welcome Mail /)
  })
})
