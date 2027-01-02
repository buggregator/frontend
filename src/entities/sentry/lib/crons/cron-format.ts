import { plainCountOf } from '@/shared/lib/formats/count-text'
import type { CronSchedule } from '../../types'

export { formatRelative } from '@/shared/lib/formats/short-ago'
export { knownTimeZone, zoneClock as formatClock } from '@/shared/lib/formats/zone-clock'

// Words for schedules, durations and times of cron monitors (#6617). Times
// are shown in the monitor's own time zone: its schedule is written in it.

const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']
const DAY_NAMES: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }

const MACROS: Record<string, string> = {
  '@yearly': 'Once a year',
  '@annually': 'Once a year',
  '@monthly': 'Monthly',
  '@weekly': 'Weekly',
  '@daily': 'Daily at 00:00',
  '@midnight': 'Daily at 00:00',
  '@hourly': 'Every hour'
}

const isNum = (v: string) => /^\d+$/.test(v)
const pad = (n: number | string) => String(n).padStart(2, '0')

const dayOfWeek = (v: string): number | null => {
  if (isNum(v)) {
    const n = Number(v)
    return n >= 0 && n <= 7 ? n % 7 : null
  }
  return DAY_NAMES[v.toLowerCase()] ?? null
}

/** Plain words for the common crontab shapes; null for anything else. */
export const describeCrontab = (expr: string): string | null => {
  const value = expr.trim()
  if (MACROS[value]) return MACROS[value]
  const every = /^@every\s+(.+)$/.exec(value)
  if (every) return `Every ${every[1]}`

  const parts = value.split(/\s+/)
  if (parts.length !== 5) return null
  const [min, hour, dom, mon, dow] = parts
  if (mon !== '*') return null

  const step = (v: string) => /^\*\/(\d+)$/.exec(v)?.[1]

  if (hour === '*' && dom === '*' && dow === '*') {
    if (min === '*') return 'Every minute'
    const s = step(min)
    if (s) return `Every ${plainCountOf(Number(s), 'minute')}`
    if (isNum(min)) return `Hourly at :${pad(min)}`
    return null
  }
  if (!isNum(min)) return null

  const hs = step(hour)
  if (hs && dom === '*' && dow === '*') return `Every ${plainCountOf(Number(hs), 'hour')} at :${pad(min)}`
  if (!isNum(hour)) return null

  const at = `${pad(hour)}:${pad(min)}`
  if (dom === '*' && dow === '*') return `Daily at ${at}`
  if (dom === '*') {
    if (dow === '1-5' || dow.toLowerCase() === 'mon-fri') return `Weekdays at ${at}`
    const d = dayOfWeek(dow)
    return d === null ? null : `${DAYS[d]} at ${at}`
  }
  if (dow === '*' && isNum(dom)) return `Monthly on day ${Number(dom)} at ${at}`
  return null
}

/** The schedule in words and as written: «Every 5 minutes» and `*\/5 * * * *`. */
export const describeSchedule = (schedule: CronSchedule | null | undefined): { words: string; expr: string } => {
  if (!schedule || !schedule.type) return { words: 'No schedule', expr: '' }
  if (schedule.type === 'interval') {
    const n = Number(schedule.value)
    const unit = schedule.unit || 'minute'
    return {
      words: Number.isFinite(n) && n > 0 ? `Every ${n === 1 ? unit : `${n} ${unit}s`}` : 'Interval',
      expr: `interval ${schedule.value} ${unit}`
    }
  }
  return { words: describeCrontab(schedule.value) ?? 'Custom schedule', expr: schedule.value }
}
