import { describe, expect, it } from 'vitest'
import type { ServerEvent } from '../../types'
import { hostOf, nearOnly } from './near'
import type { RelatedItem } from './types'

const item = (id: string, offset_ms: number, over: Partial<RelatedItem> = {}): RelatedItem => ({
  time: '', offset_ms, kind: 'dump', id, matched_by: 'time', ...over
})
const event = (payload: unknown) => ({ payload }) as ServerEvent<unknown>
const none = () => undefined
const ids = (items: RelatedItem[]) => items.map(({ id }) => id)

describe('what happened around the same time', () => {
  it('of one event: two seconds before and after it', () => {
    const near = [item('early', -2001), item('before', -2000), item('after', 1999), item('late', 5000)]
    expect(ids(nearOnly(near, [item('me', 0)], none))).toEqual(['before', 'after'])
  })

  it('of a request: close to a part of it, its end too, not all of its minutes', () => {
    const request = [item('trace', -600_000, { duration_ms: 600_000 }), item('me', 0), item('mail', -300_000)]
    const near = [item('start', -599_000), item('middle', -450_000), item('mail', -299_500), item('end', 1500)]
    expect(ids(nearOnly(near, request, none))).toEqual(['start', 'mail', 'end'])
  })

  it('a slow request that ran at that moment or ended just before it is close', () => {
    const near = [item('ran', -5600, { duration_ms: 9000 }), item('ended', -5600, { duration_ms: 5400 }), item('long over', -9000, { duration_ms: 5400 })]
    expect(ids(nearOnly(near, [item('me', 0)], none))).toEqual(['ran', 'ended'])
  })

  it('from another machine it is not of it; without a name it may be', () => {
    const events: Record<string, ServerEvent<unknown>> = {
      me: event({ server_name: 'web-1' }), same: event({ payloads: [{ origin: { hostname: 'web-1' } }] }),
      other: event([{ host: { hostname: 'db-1' } }]), empty: event({ hostname: '' })
    }
    const near = ['same', 'other', 'empty', 'unknown'].map((id) => item(id, 100))
    expect(ids(nearOnly(near, [item('me', 0)], (id) => events[id]))).toEqual(['same', 'empty', 'unknown'])
    // The event itself names none: nothing to compare with.
    expect(nearOnly(near, [item('empty', 0)], (id) => events[id])).toHaveLength(4)
  })

  it('no event, no machine', () => expect(hostOf(undefined)).toBeUndefined())
})
