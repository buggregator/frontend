import { describe, expect, it } from 'vitest'
import { dayLabel, dayLabels, withDays } from './day-label'

const at = (day: number, hour = 12, month = 11, year = 2026) => new Date(year, month, day, hour, 6)
const now = at(25, 0)

describe('the day over the rows of a list', () => {
  it('says the day in words a person uses', () => {
    expect(dayLabel(at(25, 0), now)).toBe('Today, 25 December')
    expect(dayLabel(at(24, 23), now)).toBe('Yesterday, 24 December')
    expect(dayLabel(at(18), now)).toBe('Friday, 18 December')
    expect(dayLabel(at(31, 12, 11, 2025), now)).toBe('Wednesday, 31 December 2025')
  })

  it('stands over the first row of each day', () => {
    const rows = [at(25, 0), at(24, 23), at(24, 9), at(18)]
    expect(dayLabels(rows, now)).toEqual(['', 'Yesterday, 24 December', '', 'Friday, 18 December'])
  })

  it('a list that begins on another day says so at once, one of today does not', () => {
    expect(dayLabels([at(18), at(18, 9)], now)).toEqual(['Friday, 18 December', ''])
    expect(dayLabels([at(25, 0)], now)).toEqual([''])
  })

  it('goes back to today when the oldest is first', () => {
    expect(dayLabels([at(24), at(25, 0)], now)).toEqual(['Yesterday, 24 December', 'Today, 25 December'])
  })

  it('a row without a time belongs to the day around it', () => {
    expect(dayLabels([at(24), new Date(NaN), at(24, 9)], now)).toEqual(['Yesterday, 24 December', '', ''])
  })

  it('is a row of its own, with a key of its own also when a day comes twice', () => {
    const ago = (days: number) => ({ id: `${days}`, at: new Date(Date.now() - days * 86_400_000) })
    const rows = withDays([ago(0), ago(3), { ...ago(0), id: 'late' }, { ...ago(3), id: 'again' }], ({ id }) => id, ({ at }) => at)
    expect(rows.map(({ key }) => key)).toEqual(['0', 'day-3', '3', 'day-late', 'late', 'day-again', 'again'])
    expect(rows[1].day).toBe(rows[5].day)
  })
})
