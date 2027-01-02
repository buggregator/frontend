import { describe, expect, it } from 'vitest'
import { describeCrontab, describeSchedule } from './cron-format'

describe('describeCrontab', () => {
  it.each([
    ['* * * * *', 'Every minute'],
    ['*/5 * * * *', 'Every 5 minutes'],
    ['*/1 * * * *', 'Every 1 minute'],
    ['5 * * * *', 'Hourly at :05'],
    ['0 */2 * * *', 'Every 2 hours at :00'],
    ['30 2 * * *', 'Daily at 02:30'],
    ['0 8 * * 5', 'Fridays at 08:00'],
    ['0 8 * * 7', 'Sundays at 08:00'],
    ['0 8 * * mon', 'Mondays at 08:00'],
    ['0 9 * * 1-5', 'Weekdays at 09:00'],
    ['0 4 1 * *', 'Monthly on day 1 at 04:00'],
    ['@hourly', 'Every hour'],
    ['@daily', 'Daily at 00:00'],
    ['@every 10m', 'Every 10m']
  ])('%s → %s', (expr, words) => {
    expect(describeCrontab(expr)).toBe(words)
  })

  it.each(['0 3 1 1 *', '0,30 * * * *', '0 3 * * 1,3', '1 2 3', '0 0 * * * *'])('leaves %s to the expression', (expr) => {
    expect(describeCrontab(expr)).toBeNull()
  })
})

describe('describeSchedule', () => {
  it('a crontab: words and the expression', () => {
    expect(describeSchedule({ type: 'crontab', value: '*/5 * * * *' })).toEqual({
      words: 'Every 5 minutes',
      expr: '*/5 * * * *'
    })
  })

  it('an odd crontab keeps the expression with neutral words', () => {
    expect(describeSchedule({ type: 'crontab', value: '0,30 * * * *' })).toEqual({
      words: 'Custom schedule',
      expr: '0,30 * * * *'
    })
  })

  it('an interval', () => {
    expect(describeSchedule({ type: 'interval', value: '10', unit: 'minute' })).toEqual({
      words: 'Every 10 minutes',
      expr: 'interval 10 minute'
    })
    expect(describeSchedule({ type: 'interval', value: '1', unit: 'hour' }).words).toBe('Every hour')
  })

  it('no schedule (a ping job before it gets one)', () => {
    expect(describeSchedule(null)).toEqual({ words: 'No schedule', expr: '' })
    expect(describeSchedule({ type: '', value: '' })).toEqual({ words: 'No schedule', expr: '' })
  })
})
