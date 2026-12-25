import { normalizeEvent } from '@/shared/lib/normalize-event'
import { EventTypes } from '@/shared/types'
import type { ServerEvent, NormalizedEvent } from '@/shared/types'
import type { SMTP, SmtpMeta } from '../types'
import { listBadges } from './smtp-parts'

// How it was sent: only what the server's preview or the full event says.
const format = ({ html, text, has_html, excerpt }: SMTP): string[] => {
  if (has_html && !excerpt) return ['HTML']
  if (html) return [text ? 'multipart' : 'HTML']
  return []
}

export const normalizeSmtpEvent = (event: ServerEvent<SMTP>): NormalizedEvent<SMTP, SmtpMeta> =>
  normalizeEvent(event, {
    type: EventTypes.Smtp,
    labels: [...format(event.payload), ...listBadges(event.payload)],
    meta: { project: event.project, searchText: event.searchable_text ?? '' }
  })
