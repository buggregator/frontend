import { normalizeEvent } from '@/shared/lib/normalize-event'
import { EventTypes, type NormalizedEvent, type ServerEvent } from '@/shared/types'
import type { CspPayload } from '../types'
import { cspLabels } from './csp-report'

export const normalizeCspEvent = (event: ServerEvent<CspPayload>): NormalizedEvent<CspPayload> =>
  normalizeEvent(event, { type: EventTypes.Csp, labels: cspLabels(event.payload.reports ?? []) })
