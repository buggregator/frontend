import type { FacetField } from '@/shared/lib/feed-filters'

// A page's own fields for «+ Add filter» (LLM calls), instead of the feed's:
// include only, and a value may come without a count.
// closed: only the listed values exist, a typed one is no filter.
export type OwnField = FacetField & { closed?: boolean }
export type OwnValues = Record<string, { value: string; count?: number }[]>
export type OwnFields = {
  fields: readonly OwnField[]
  load: () => Promise<OwnValues>
}

// A filter chip of the bar. A page's own filters (the level of Sentry
// exceptions, the source of traces) come in as chips too: `extra` of the bar.
export type BarChip = {
  id: string
  name: string
  value: string
  not?: boolean
}
