import { EventTypes, type EventType } from '@/shared/types'
import type { SegmentedOption } from '@/shared/ui'

const DUMP_SOURCES: { type: EventType; label: string }[] = [
  { type: EventTypes.RayDump, label: 'Ray' },
  { type: EventTypes.VarDump, label: 'VarDumper' }
]

// The source filter of the Dumps kind (menu variant B, #9246): each source is
// its own page. Empty when the page is no dumps page or one source is all
// there is.
export const dumpSourceOptions = (
  current: string,
  available: string[],
  count: (type: EventType) => number
): SegmentedOption<EventType>[] => {
  const sources = DUMP_SOURCES.filter(({ type }) => available.includes(type))
  if (sources.length < 2 || !sources.some(({ type }) => type === current)) return []
  return sources.map(({ type, label }) => ({ value: type, label, count: count(type) }))
}
