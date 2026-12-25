import { describe, expect, it } from 'vitest'
import { deskTitleOf } from './desk-title'
import { detail, ITEMS } from './request-mocks'

describe('the head of an open request', () => {
  it.each([[10, '10 s', true], [40, '4.0 s+', false]])('a part of the trace that began before its first event: after %s s it says what the list says', (after, duration, isRunning) => {
    const at = 1_790_000_000
    const iso = (seconds: number) => new Date(seconds * 1000).toISOString()
    const items = [
      { ...ITEMS[0], type: undefined, time: iso(at - 20) },
      { ...ITEMS[0], id: 'a', type: 'sentry', time: iso(at) },
      { ...ITEMS[0], id: 'b', type: 'sentry', time: iso(at + 4) }
    ]
    const part = { ...detail(), spans: [], has_root: false }
    part.transaction = { ...part.transaction, duration_ms: 900 }
    // The list counts from the first event of the feed, `at`.
    expect(deskTitleOf({ items, detail: part, events: [] } as never, at + after)).toMatchObject({ duration, isRunning })
  })
})
