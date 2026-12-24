import { normalizeEvent } from '@/shared/lib/normalize-event'
import { EventTypes } from '@/shared/types'
import type { ServerEvent, NormalizedEvent } from '@/shared/types'
import type { SMTP } from '../types'
import { listBadges } from './smtp-parts'

// How it was sent: only what the server's preview or the full event says.
const format = ({ html, text }: SMTP): string[] => {
  if (html) return [text ? 'multipart' : 'HTML']
  return []
}

export const normalizeSmtpEvent = (event: ServerEvent<SMTP>): NormalizedEvent<SMTP> =>
  normalizeEvent(event, {
    type: EventTypes.Smtp,
    labels: [...format(event.payload), ...listBadges(event.payload)]
  })
