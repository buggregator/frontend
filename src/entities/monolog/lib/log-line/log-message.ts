import type { TagTone } from '@/shared/ui/event-tag'
import type { MonologLevelKey } from './log-level'
import { isMonologErrorLevel } from './log-level'

const TITLE_MAX = 200

// A record is named by the first line of its message. `rest`: what the title
// does not show, all of it when the first line itself is too long.
export const messageTitle = (message: string): { title: string; rest: string } => {
  const text = message.trim()
  const [first] = text.split('\n', 1)
  if (first.length > TITLE_MAX) return { title: `${first.slice(0, TITLE_MAX - 1)}…`, rest: text }
  return { title: first.trim() || 'Empty message', rest: text.slice(first.length + 1).trimEnd() }
}

export const levelTone = (key: MonologLevelKey): TagTone | undefined => {
  if (isMonologErrorLevel(key)) return 'err'
  if (key === 'warning') return 'warn'
  return key === 'debug' ? undefined : 'info'
}
