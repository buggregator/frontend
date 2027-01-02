import { describe, expect, it } from 'vitest'
import { formatRelative, timeAgo } from './short-ago'

const NOW = Date.parse('2026-11-17T10:00:00Z')

describe('timeAgo', () => {
  it.each([
    ['2026-11-17T09:59:40Z', 'just now'],
    ['2026-11-17T09:55:00Z', '5 min ago'],
    ['2026-11-17T08:00:00Z', '2 h ago'],
    ['2026-11-14T10:00:00Z', '3 d ago'],
    ['2026-11-17T10:05:00Z', 'just now'],
  ])('%s → %s', (iso, text) => {
    expect(timeAgo(iso, NOW)).toBe(text)
  })

  it('is empty for a missing or broken date', () => {
    expect(timeAgo(undefined, NOW)).toBe('')
    expect(timeAgo('soon', NOW)).toBe('')
  })
})

describe('formatRelative', () => {
  const now = Date.parse('2026-11-21T14:12:00Z')
  it.each([
    ['2026-11-21T14:11:50Z', 'just now'],
    ['2026-11-21T14:10:00Z', '2 min ago'],
    ['2026-11-21T14:15:00Z', 'in 3 min'],
    ['2026-11-21T09:12:00Z', '5 h ago'],
    ['2026-11-18T14:12:00Z', '3 d ago']
  ])('%s → %s', (iso, text) => {
    expect(formatRelative(iso, now)).toBe(text)
  })

  it('nothing for no time or a bad one', () => {
    expect(formatRelative(null, now)).toBe('')
    expect(formatRelative('soon', now)).toBe('')
  })
})
