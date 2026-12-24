import type { EventSummary } from '@/shared/types'
import type { Monolog } from '../types'
import { levelTone, messageTitle, monologContextSummary, monologLevelKey } from './log-line'

export const monologSummary = (payload: Monolog): EventSummary => {
  const level = monologLevelKey(payload.level, payload.level_name)
  const said = levelTone(level)
  const tone = said === 'err' || said === 'warn' ? said : undefined
  return {
    kind: 'Log',
    title: messageTitle(payload.message ?? '').title,
    line: [`channel ${payload.channel || 'app'}`, monologContextSummary(payload.context)]
      .filter(Boolean)
      .join(', '),
    // A quiet level says nothing new.
    state: tone && (payload.level_name?.toLowerCase() || level),
    tone
  }
}
