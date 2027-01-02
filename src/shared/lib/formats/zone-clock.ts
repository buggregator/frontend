// Day and month by the browser's en-GB: «25 Dec», but «20 Sept», where
// `formatDate` says «20 Sep».
const formatters = new Map<string, Intl.DateTimeFormat>()
const formatter = (timeZone: string, withSeconds: boolean) => {
  const key = `${timeZone}|${withSeconds}`
  let f = formatters.get(key)
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: withSeconds ? '2-digit' : undefined,
        hourCycle: 'h23'
      })
    } catch {
      // A time zone this browser does not know: UTC, and say so.
      return formatter('UTC', withSeconds)
    }
    formatters.set(key, f)
  }
  return f
}

export const knownTimeZone = (timeZone: string | null | undefined): string => {
  if (!timeZone) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone })
    return timeZone
  } catch {
    return 'UTC'
  }
}

/**
 * A time in a time zone that is not the browser's (a monitor's): «14:10» today, «20 Nov 02:30» another day.
 * `seconds` adds them (check-in rows).
 */
export const zoneClock = (
  iso: string | null | undefined,
  timeZone: string,
  now: number,
  seconds = false
): string => {
  if (!iso) return ''
  const at = Date.parse(iso)
  if (Number.isNaN(at)) return ''
  const f = formatter(knownTimeZone(timeZone), seconds)
  const parts = (t: number) => Object.fromEntries(f.formatToParts(t).map((p) => [p.type, p.value]))
  const p = parts(at)
  const today = parts(now)
  const time = seconds ? `${p.hour}:${p.minute}:${p.second}` : `${p.hour}:${p.minute}`
  return p.day === today.day && p.month === today.month ? time : `${p.day} ${p.month} ${time}`
}
