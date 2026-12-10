import type { LogLine } from './log-line'
import { searchWords, type LogsFilters } from './logs-filters'

// Whether a live line belongs on screen under these filters: the server's
// rules for the list — source, level, channel, service and trace as picked,
// and the search in the message (any case; here every word of it).
export const matchesLog = (line: LogLine, f: LogsFilters): boolean => {
  if (f.sources.length && !f.sources.includes(line.source)) return false
  if (f.levels.length && !f.levels.includes(line.level)) return false
  if (f.channel && line.channel !== f.channel) return false
  if (f.service && line.service_name !== f.service) return false
  if (f.trace && line.trace_id !== f.trace) return false
  const words = searchWords(f.q)
  if (!words.length) return true
  const text = line.body.toLowerCase()
  return words.every((w) => text.includes(w))
}
