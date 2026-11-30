import { describe, expect, it } from 'vitest'
import { clampStickyLimit, fitToLimit, saysSticky, stickId, STICKY_LIMIT_DEFAULT, unstickId } from './sticky-list'

describe('stickId', () => {
  it('adds an event at the end, in the order made sticky', () => {
    expect(stickId(['a'], 'b', ['a'], 3, 'person')).toEqual({ ids: ['a', 'b'], released: [] })
  })

  it('does nothing for an event already sticky', () => {
    expect(stickId(['a', 'b'], 'a', ['a', 'b'], 3, 'person')).toEqual({ ids: ['a', 'b'], released: [] })
  })

  it('refuses a person past the limit', () => {
    expect(stickId(['a', 'b'], 'c', ['a', 'b'], 2, 'person')).toBe('full')
  })

  it('releases the oldest for the server past the limit', () => {
    expect(stickId(['a', 'b'], 'c', ['a', 'b'], 2, 'server')).toEqual({ ids: ['b', 'c'], released: ['a'] })
  })

  // A smaller limit set later: the server releases enough to fit.
  it('releases as many as needed to fit a lowered limit', () => {
    expect(stickId(['a', 'b', 'c'], 'd', ['a', 'b', 'c'], 2, 'server')).toEqual({ ids: ['c', 'd'], released: ['a', 'b'] })
  })

  it('counts only events that are in the feed', () => {
    // «gone» was cleared or belongs to another project
    expect(stickId(['gone', 'a'], 'b', ['a'], 2, 'person')).toEqual({ ids: ['gone', 'a', 'b'], released: [] })
  })
})

describe('fitToLimit', () => {
  it('releases the oldest events in the feed past a lowered limit', () => {
    expect(fitToLimit(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd'], 2)).toEqual({ ids: ['c', 'd'], released: ['a', 'b'] })
  })

  it('keeps everything within the limit, and ids not in the feed', () => {
    expect(fitToLimit(['gone', 'a', 'b'], ['a', 'b'], 2)).toEqual({ ids: ['gone', 'a', 'b'], released: [] })
  })
})

describe('unstickId', () => {
  it('removes the id', () => {
    expect(unstickId(['a', 'b'], 'a')).toEqual(['b'])
  })
})

describe('clampStickyLimit', () => {
  it('keeps the limit between 1 and 20', () => {
    expect(clampStickyLimit(0)).toBe(1)
    expect(clampStickyLimit(5.4)).toBe(5)
    expect(clampStickyLimit(99)).toBe(20)
    expect(clampStickyLimit(Number.NaN)).toBe(STICKY_LIMIT_DEFAULT)
  })
})

describe('saysSticky', () => {
  it('reads is_sticky on the event or in the payload', () => {
    expect(saysSticky({ is_sticky: true })).toBe(true)
    expect(saysSticky({ payload: { is_sticky: true } })).toBe(true)
    expect(saysSticky({ payload: { is_sticky: 'yes' } })).toBe(false)
    expect(saysSticky({ payload: 'text' })).toBe(false)
    expect(saysSticky({})).toBe(false)
  })
})
