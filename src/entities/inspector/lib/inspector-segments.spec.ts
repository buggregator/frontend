import { describe, expect, it } from 'vitest'
import type { Inspector } from '../types'
import { msText, queriesOf, readSegments, timeOutside } from './inspector-segments'

const transaction = { model: 'transaction', type: 'request', hash: 'h', duration: 100, timestamp: 1, host: { hostname: 'shop', ip: '', os: '' } }
const segment = (type: string, start: number | undefined, duration: number, more = {}) =>
  ({ model: 'segment', type, label: `${type} label`, start, duration, transaction: { hash: 'h', name: '', timestamp: 1 }, ...more })
const payload = (...rest: object[]) => [transaction, ...rest] as unknown as Inspector

describe('readSegments', () => {
  it('places each part on the time of the whole, and marks the longest', () => {
    const rows = readSegments(payload(segment('db.sqlite', 10, 5), segment('view', 20, 50)))
    expect(rows.map((r) => [r.kind, r.left, r.width, r.isLongest])).toEqual([['db', 10, 5, false], ['view', 20, 50, true]])
  })

  it('keeps a bar inside its track when a part outlives the transaction', () => {
    const [row] = readSegments(payload(segment('http', 90, 60)))
    expect([row.left, row.width]).toEqual([90, 10])
  })

  it('leaves the end free when no part ran there', () => {
    const [first, last] = readSegments(payload(segment('db', 0, 20), segment('view', 20, 40)))
    expect([first.width, last.left + last.width]).toEqual([20, 60])
  })

  it('leaves out other models and parts of another transaction', () => {
    const rows = readSegments(payload({ model: 'error', message: 'x' }, segment('db', 1, 1, { transaction: { hash: 'other' } })))
    expect(rows).toEqual([])
  })

  it('takes the whole query with its values, not the cut label', () => {
    const [row] = readSegments(payload(segment('pgsql', 1, 1, { label: 'select…', context: { db: { connection: 'main', query: 'select ?', bindings: ['a', 2] } } })))
    expect(row).toMatchObject({ kind: 'pgsql', label: 'select ?', sql: 'select ?\n-- ["a",2]', connection: 'main' })
  })

  it('shows named values of a query, and a part without a type', () => {
    const [named, untyped] = readSegments(payload(
      segment('db', 1, 1, { context: { db: { query: 'select :id', bindings: { id: 7 } } } }),
      segment('x', 1, 1, { type: undefined, label: undefined })
    ))
    expect(named.sql).toBe('select :id\n-- {"id":7}')
    expect(untyped).toMatchObject({ kind: 'part', label: 'part' })
  })

  it('reads numbers sent as text', () => {
    const rows = readSegments([{ ...transaction, duration: '100' }, segment('x', '10' as never, '50' as never)] as unknown as Inspector)
    expect(rows[0]).toMatchObject({ start: 10, duration: 50, left: 10, width: 50 })
  })

  it('survives parts without numbers and a transaction without duration', () => {
    const rows = readSegments([{ ...transaction, duration: 0 }, segment('x', undefined, 0)] as unknown as Inspector)
    expect(rows[0]).toMatchObject({ start: 0, left: 0, width: 0, isLongest: false })
  })
})

describe('timeOutside', () => {
  it('counts overlapping parts once', () => {
    const rows = readSegments(payload(segment('a', 0, 40), segment('b', 20, 40), segment('c', 80, 10)))
    expect(timeOutside(rows, 100)).toBe(30)
  })
})

describe('queriesOf', () => {
  it('counts the queries and their time', () => {
    const db = { context: { db: { query: 'select 1', bindings: [] } } }
    const rows = readSegments(payload(segment('db.sqlite', 1, 0.9, db), segment('mysql', 3, 0.6, db), segment('view', 4, 1)))
    expect(queriesOf(rows)).toEqual({ count: 2, duration: 1.5, first: 'select 1' })
  })
})

describe('msText', () => {
  it.each([[0, '0 ms'], [0.07, '0.07 ms'], [1.5, '1.5 ms'], [80.84, '80.8 ms'], [111.06, '111 ms'], [1231.5, '1.23 s']])('%s', (ms, text) => {
    expect(msText(ms)).toBe(text)
  })
})
