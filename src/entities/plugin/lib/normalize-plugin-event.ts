import { normalizeEvent } from '@/shared/lib/normalize-event'
import { EventTypes, type LabelColor, type NormalizedEvent, type ServerEvent } from '@/shared/types'
import type { PluginPayload } from '../types'

const COLORS: Partial<Record<string, LabelColor>> = { red: 'red', yellow: 'amber', green: 'green', blue: 'blue' }

export const normalizePluginEvent = (event: ServerEvent<PluginPayload>): NormalizedEvent<PluginPayload> =>
  normalizeEvent(event, {
    type: EventTypes.Plugin,
    labels: (event.payload.labels ?? []).map(({ text, color }) => ({ text, color: COLORS[color ?? ''] ?? 'gray' }))
  })
