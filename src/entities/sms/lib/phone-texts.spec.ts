import { describe, expect, it } from 'vitest'
import { lockedText, senderName, type PhoneMessage } from './phone'
import { cutCaption, notificationCaption, threadCaption } from './phone-captions'
import { conversations, rowTime, threadBefore, threadTime } from './phone-history'
import { smsFactRows } from './sms-fact-rows'
import { smsFacts } from './sms-facts'
import { textPieces } from './text-pieces'

const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 5)
const sms = (id: string, from: string, date: Date): PhoneMessage => ({ id, from, date, message: `text ${id}` })
const facts = (message: string, from = 'AcmeBank') => smsFacts({ from, message })
const texts = (captions: { text: string }[]) => captions.map((c) => c.text)

describe('the phone when the SMS came', () => {
  const current = sms('now', 'Bank', at(23, 18))
  const earlier = [
    sms('b1', 'Bank', at(22, 9)),
    sms('s1', 'Shop', at(21, 9)),
    sms('b2', 'Bank', at(23, 9)),
    sms('s2', 'Shop', at(23, 10))
  ]

  it('has one row a sender: this SMS first, then the newest', () => {
    expect(conversations(current, earlier).map((m) => m.id)).toEqual(['now', 's2'])
  })

  it('has the earlier SMS of the sender in the thread, the oldest first', () => {
    expect(threadBefore(current, earlier).map((m) => m.id)).toEqual(['b1', 'b2'])
  })

  it('tells the time as phones do', () => {
    const now = at(23, 18)
    expect([rowTime(now, now), rowTime(at(22, 23), now), rowTime(at(3, 9), now)]).toEqual(['18:05', 'Yesterday', '3 Dec'])
    expect([threadTime(now, now), threadTime(at(22, 23), now)]).toEqual(['Today 18:05', 'Yesterday 23:05'])
    expect(rowTime(null, now)).toBe('')
  })

  it('hides the text on a locked iPhone, on Android only with a code', () => {
    expect(lockedText('ios', false)).toBe('Text Message')
    expect(lockedText('android', true)).toBe('Sensitive notification content hidden')
    expect(lockedText('android', false)).toBeNull()
  })
})

describe('captions', () => {
  const text = 'Someone is signing in. Enter the code 730518.'

  it('says whether the code is seen', () => {
    expect(cutCaption(text, facts(text), 20)).toEqual([
      { text: 'About 20 of 45 characters fit.' },
      { text: 'The code is cut off.', tone: 'warn' }
    ])
    expect(texts(cutCaption(text, facts(text), text.length))).toEqual(['The whole text fits.', 'The code is visible.'])
  })

  it('claims nothing before the text is measured', () => {
    expect(cutCaption(text, facts(text), undefined)).toEqual([])
  })

  it('says a cut link', () => {
    const link = 'Track it here: http://shop.example/t/8Fq2Lx'
    expect(texts(cutCaption(link, facts(link), 25))).toContain('The link is cut off.')
  })

  it('explains the locked screen', () => {
    const caption = (os: 'ios' | 'android', message: string) =>
      texts(notificationCaption(message, facts(message), os, 'locked', {}))[0]
    expect(caption('ios', text)).toContain('after unlocking')
    expect(caption('android', text)).toContain('hides a text with a code')
    expect(caption('android', 'Hello')).toContain('is shown')
    expect(caption('ios', '')).toBe('Nothing to show.')
  })

  it('counts the thread only as far as it knows', () => {
    const history = { state: 'ready', earlier: [], isCut: false } as const
    expect(texts(threadCaption('Hi', { ...history, earlier: [] }, 0))).toEqual(['No earlier SMS from this sender.'])
    expect(texts(threadCaption('Hi', { ...history, earlier: [] }, 2))).toEqual(['2 earlier SMS in the same thread.'])
    expect(texts(threadCaption('Hi', { ...history, earlier: [], isCut: true }, 2))[0]).toMatch(/^At least 2/)
    expect(threadCaption('Hi', { ...history, earlier: [], isCut: true }, 0)).toEqual([])
    expect(threadCaption('Hi', { ...history, earlier: [], state: 'loading' }, 0)).toEqual([])
    expect(texts(threadCaption('Hi', { ...history, earlier: [], state: 'failed' }, 0))[0]).toContain('Could not load')
  })
})

describe('smsFactRows', () => {
  const rows = (message: string, from = 'AcmeBank', cuts = { ios: {}, android: {} }) => {
    const list = smsFactRows({ from, message }, facts(message, from), cuts)
    return Object.fromEntries(
      list.map((r) => [r.key, { ...r, text: r.text.map((p) => (typeof p === 'string' ? p : `«${p.code}»`)).join('') }])
    )
  }

  it('shows how to save parts', () => {
    const { length, encoding } = rows(`Can’t ${'a'.repeat(140)}`)
    expect(length).toMatchObject({ value: '3 parts', warn: true, text: '146 characters. 67 fit in each part, 55 left.' })
    expect(encoding).toMatchObject({ value: 'Unicode', warn: true, text: "Because of «’». With «'» instead: 1 part." })
  })

  it('does not blame a language', () => {
    expect(rows('Привет, Анна').encoding).toMatchObject({ warn: false, text: 'Characters outside the basic SMS alphabet.' })
  })

  it('says when characters count twice', () => {
    expect(rows('5€').length.text).toBe('2 characters, sent as 3. 160 fit in one part, 157 left.')
  })

  it('says on which phone the code is likely cut', () => {
    const text = 'Enter the code 730518'
    expect(rows(text, 'A', { ios: { short: 21 }, android: { short: 10 } } as never).code).toMatchObject({
      warn: true,
      copy: '730518',
      text: 'Likely cut off in the notification on Android. Not tied to a site.'
    })
    expect(rows(text).code).toMatchObject({ warn: false, text: 'Not tied to a site.' })
  })

  it('keeps a place for a code or a link only when there is one', () => {
    expect(Object.keys(rows('Your code is 4417'))).toEqual(['length', 'encoding', 'code', 'sender'])
    expect(Object.keys(rows('Hello'))).toEqual(['length', 'encoding', 'link', 'sender'])
    expect(Object.keys(rows('Code 4417, https://a.example'))).toEqual(['length', 'encoding', 'code', 'link', 'sender'])
  })

  it('warns about http', () => {
    expect(rows('http://a.example').link).toMatchObject({ value: '1, over http, not https', warn: true, open: 'http://a.example' })
    expect(rows('https://a.example').link).toMatchObject({ value: '1, over https', warn: false, text: 'a.example' })
    expect(rows('https://a.example http://b.example').link).toMatchObject({ value: '2, 1 over http', text: 'a.example, b.example' })
  })

  it('names a character nobody can see', () => {
    const { text } = rows(`1\u00a0200 ${'a'.repeat(100)}`).encoding
    expect(text).toBe('Because of no-break space. With space instead: 1 part.')
    expect(rows('a\tb').encoding.text).toBe('Because of tab.')
    expect(rows('’\u200b\u2060').encoding.text).toBe('Because of «’», zero-width space, U+2060.')
  })

  it('does not take a Messaging Service or a channel address for a name', () => {
    expect(rows('Reply now', 'MG9752274e9e519418a7406176694466fa').sender).toMatchObject({
      value: 'Messaging Service',
      warn: false,
      text: 'Twilio picks the sender from «MG9752274e9e519418a7406176694466fa».'
    })
    expect(rows('Hi', 'whatsapp:+14155238886').sender).toMatchObject({ value: 'Channel address', warn: false })
    expect(senderName('MG9752274e9e519418a7406176694466fa')).toBe('Sender picked by Twilio')
  })

  it('checks the sender', () => {
    expect(rows('Hi', 'AcmeBankZurich').sender).toMatchObject({ value: 'A name', warn: true, text: 'Too long: 14 characters, a name can have 11.' })
    expect(rows('Reply STOP', 'AcmeBank').sender.warn).toBe(true)
    expect(rows('Reply STOP', '+15005550006').sender.warn).toBe(false)
    expect(rows('', '').sender.value).toBe('Missing')
    expect(rows('', '').length.value).toBe('Empty')
  })
})

describe('textPieces', () => {
  it('puts the notes between the pieces and loses no character', () => {
    const text = `Can’t open {{ name }}? The code is 4417, see https://a.example/4417. ${'b'.repeat(80)}`
    const pieces = textPieces(text, facts(text), { ios: { short: 30 }, android: { short: 12 } })
    expect(pieces.map((p) => (p.kind === 'text' ? p.text : '')).join('')).toBe(text)
    expect(pieces.filter((p) => p.kind === 'cut').map((p) => p.phone)).toEqual(['iPhone', 'Android'].reverse())
    expect(pieces.filter((p) => p.kind === 'part').map((p) => p.number)).toEqual([2, 3])
    const marked = (mark: string) => pieces.filter((p) => p.kind === 'text' && p.mark === mark).map((p) => p.kind === 'text' && p.text)
    expect(marked('foreign')).toEqual(['’'])
    expect(marked('unfilled').join('')).toBe('{{ name }}')
    expect(marked('code')[0]).toBe('4417')
  })

  it('marks the code as a whole number only', () => {
    const text = 'Your code is 1234. Call 0041234567890. Again: 1234'
    expect(textPieces(text, facts(text)).filter((p) => p.kind === 'text' && p.mark === 'code')).toHaveLength(2)
  })

  it('has no notes in the bubble', () => {
    const text = 'a'.repeat(200)
    expect(textPieces(text, facts(text))).toEqual([{ kind: 'text', text, mark: undefined }])
    expect(textPieces('', facts(''))).toEqual([])
  })
})
