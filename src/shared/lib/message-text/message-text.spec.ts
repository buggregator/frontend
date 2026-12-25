import { describe, expect, it } from 'vitest'
import { findCode } from './message-code'
import { messagePieces, paragraphsOf } from './message-pieces'
import { findHit, fromHit } from './search-hit'

describe('findCode', () => {
  it.each([
    ['Your code is 4417 for order NW-20418', '4417'],
    ['G-482913 is your Google verification code', '482913'],
    ['FB-12345 is your Facebook confirmation code', '12345'],
    ['Code: 482913.', '482913']
  ])('%s', (text, code) => expect(findCode(text)?.value).toBe(code))

  it.each(['Use the code on your order NW-20418', 'The code of the door opens at 14:00', 'pin A4417', 'Use promo code WINTER24 until 31.12.2026'])('no code: %s', (text) => {
    expect(findCode(text)).toBeNull()
  })

  it('of a mail is near its word, and is not a year', () => {
    const mail = (text: string) => findCode(text, { isMail: true })?.value
    expect(mail('Your sign-in code\nHi Anna,\n\n730415 works for ten minutes.')).toBe('730415')
    expect(mail('Reset your password\n\nNorthwind, 2026')).toBeUndefined()
    expect(mail(`Reset your password\n${'Open the link below. '.repeat(5)}\n10115 Berlin`)).toBeUndefined()
    expect(mail('Your code is 1984, © 2026')).toBeUndefined()
  })
})

describe('messagePieces', () => {
  it('marks links and the code, not the digits of a link', () => {
    expect(messagePieces('Code 7731: https://a.example/7731, 77310', '7731')).toEqual([
      { text: 'Code ' }, { text: '7731', mark: 'code' }, { text: ': ' },
      { text: 'https://a.example/7731', mark: 'link' }, { text: ', 77310' }
    ])
    expect(messagePieces('Hello')).toEqual([{ text: 'Hello' }])
  })

  it('paragraphs are parted by empty lines, whatever the line ends', () => {
    expect(paragraphsOf('Hi,\r\n\r\none\r\ntwo\n\n\nthree\n')).toEqual(['Hi,', 'one\ntwo', 'three'])
  })
})

describe('the search in a text', () => {
  it('any space of the query fits any of the text, and no sign is a pattern', () => {
    expect(findHit('Pay\nagain (now)', 'pay again (')).toEqual({ start: 0, text: 'Pay\nagain (' })
    expect(findHit('Pay', ' ')).toBeNull()
    expect(findHit('Pay', 'p.y')).toBeNull()
  })

  const from = (text: string, query: string) => fromHit(text, findHit(text, query))
  const long = `Hi Anna,\n\n${'The bank did not answer. '.repeat(10)}`

  it('a near hit leaves the text as it is', () => {
    expect(from(`${long}`, 'bank')).toBe(long)
    expect(from(long, 'nothing')).toBe(long)
  })

  it('a far hit starts at its sentence or its line', () => {
    expect(from(`${long}We finish it by hand. Bye.`, 'by hand')).toBe('… We finish it by hand. Bye.')
    expect(from(`${long}\nCall us by hand`, 'by hand')).toBe('… Call us by hand')
  })

  it('many short lines are far too: the card ends before them', () => {
    expect(from('a\nb\nc\nd\ne\nby hand', 'by hand')).toBe('… by hand')
  })

  it('a hit deep in one long sentence is not left under the fold', () => {
    const start = from('word '.repeat(200) + 'needle', 'needle')
    expect(start.indexOf('needle')).toBeLessThan(130)
    expect(start).toMatch(/^… word /)
  })
})
