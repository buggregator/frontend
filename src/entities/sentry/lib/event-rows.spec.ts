import { describe, expect, it } from 'vitest'
import type { Sentry } from '../types'
import { userRows } from './event-rows'

const rowsOf = (user: unknown) =>
  userRows({ user } as Sentry).map(({ label, value }) => [label, value])

describe('userRows (#12369)', () => {
  it('known fields first, then the ones of the app, those inside data too', () => {
    expect(rowsOf({ plan: 'pro', email: 'ann@example.com', id: 0, data: { team: 'core' } })).toEqual([
      ['ID', 0],
      ['Email', 'ann@example.com'],
      ['team', 'core'],
      ['plan', 'pro']
    ])
  })

  it('no rows without a user, for an empty PHP array and for empty fields', () => {
    expect(rowsOf(undefined)).toEqual([])
    expect(rowsOf(null)).toEqual([])
    expect(rowsOf([])).toEqual([])
    expect(rowsOf({ id: null, email: '', data: [], geo: {} })).toEqual([])
  })

  it('the mark of the browser SDK is no address', () => {
    expect(rowsOf({ ip_address: '{{auto}}' })).toEqual([])
  })

  it('an empty own field does not hide the one inside data', () => {
    expect(rowsOf({ id: null, data: { id: 7 } })).toEqual([['ID', 7]])
  })
})
