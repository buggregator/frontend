import type { LogLine } from './log-line'
import type { LogsFilters } from './logs-filters'

// Whether a live line belongs on screen under these filters: the server's
// rules for the list — source, level, channel, service and trace as picked,
// and the search: the whole phrase in the message, any case (as the server).
export const matchesLog = (line: LogLine, f: LogsFilters): boolean => {
  if (f.sources.length && !f.sources.includes(line.source)) return false
  if (f.levels.length && !f.levels.includes(line.level)) return false
  if (f.channel && line.channel !== f.channel) return false
  if (f.service && line.service_name !== f.service) return false
  if (f.trace && line.trace_id !== f.trace) return false
  const q = f.q.trim().toLowerCase()
  return !q || line.body.toLowerCase().includes(q)
}
