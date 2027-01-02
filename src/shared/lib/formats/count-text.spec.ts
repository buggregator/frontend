import { describe, expect, it } from 'vitest'
import { countOf, countText, numberText, plainCountOf, stepOf, wordOf } from './count-text'

describe('counting words', () => {
  it.each([
    [0, '0 calls', '0 calls'],
    [1, '1 call', '1 call'],
    [2, '2 calls', '2 calls'],
    [12480, '12,480 calls', '12480 calls']
  ])('%s', (n, grouped, plain) => {
    expect(countOf(n, 'call')).toBe(grouped)
    expect(plainCountOf(n, 'call')).toBe(plain)
  })

  it('a word with a plural of its own', () => {
    expect([countOf(1, 'query', 'queries'), plainCountOf(3, 'query', 'queries')]).toEqual(['1 query', '3 queries'])
  })

  it('the word alone', () => expect([0, 1, 2].map((n) => wordOf(n, 'event'))).toEqual(['events', 'event', 'events']))

  it('a step of time', () => expect([1, 10].map((n) => stepOf(n, 'minute'))).toEqual(['minute', '10 minutes']))

  it('numbers', () => {
    expect(numberText(12480)).toBe('12,480')
    expect([countText(500), countText(500, 500), countText(13, 1500)]).toEqual(['500', '500', '13 of 1,500'])
  })
})
