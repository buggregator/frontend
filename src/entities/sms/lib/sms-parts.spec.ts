import { describe, expect, it } from 'vitest'
import { countParts, plainVersion } from './sms-parts'

describe('countParts', () => {
  it.each([
    ['nothing', '', 0],
    ['160 basic characters', 'a'.repeat(160), 1],
    ['161', 'a'.repeat(161), 2],
    ['306', 'a'.repeat(306), 2],
    ['307', 'a'.repeat(307), 3],
    ['70 Cyrillic', 'я'.repeat(70), 1],
    ['71 Cyrillic', 'я'.repeat(71), 2],
    ['134 Cyrillic', 'я'.repeat(134), 2],
    ['135 Cyrillic', 'я'.repeat(135), 3],
    ['80 euro signs, two characters each', '€'.repeat(80), 1],
    ['81 euro signs', '€'.repeat(81), 2],
    ['35 emoji', '🎉'.repeat(35), 1],
    ['36 emoji', '🎉'.repeat(36), 2],
    ['67 emoji: none is split between parts', '🎉'.repeat(67), 3]
  ])('%s', (_, text, parts) => {
    expect(countParts(text).parts).toBe(parts)
  })

  it('names the characters that switch the whole SMS to Unicode, each once', () => {
    const count = countParts('Can’t, won’t 🎉')
    expect(count.unicode).toBe(true)
    expect(count.foreign).toEqual(['’', '🎉'])
    expect(countParts('naïve').foreign).toEqual(['ï'])
    expect(countParts('^{}[~]|€\\').unicode).toBe(false)
  })

  it('says where the next part starts and how much is left', () => {
    const count = countParts('a'.repeat(160))
    expect(count).toMatchObject({ perPart: 160, left: 0, starts: [], fill: [1] })
    expect(countParts('a'.repeat(200))).toMatchObject({ perPart: 153, left: 106, starts: [153], fill: [1, 47 / 153] })
    // 66 of 67 units: the 34th emoji needs two and goes to part 2.
    expect(countParts('🎉'.repeat(36)).starts).toEqual([66])
  })

  it('counts characters and network units apart', () => {
    expect(countParts('5€')).toMatchObject({ characters: 2, units: 3 })
    expect(countParts('🎉')).toMatchObject({ characters: 1, units: 2 })
    expect(countParts('Hi 👨‍👩‍👧')).toMatchObject({ characters: 4, units: 11 })
  })
})

describe('plainVersion', () => {
  const plain = (text: string) => plainVersion(text, countParts(text))

  it('counts the parts with plain characters instead', () => {
    expect(plain(`${'a'.repeat(140)}’…`)).toEqual({ replacements: ["'", '...'], parts: 1 })
  })

  it('has no offer for basic text, nor when one character has no plain one', () => {
    expect(plain('Hello')).toBeNull()
    expect(plain('Can’t 🎉')).toBeNull()
  })
})
