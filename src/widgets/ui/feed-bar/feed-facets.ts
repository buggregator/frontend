import { FACET_FIELDS, facetLabel, isTagKey, type FeedFilter } from '@/shared/lib/feed-filters'
import type { FacetCounts } from '@/shared/lib/io'
import type { ListStatus } from '@/shared/ui'
import type { BarFilter, FilterState } from '@/shared/ui/fields/filter-bar'

// Always in the bar; the other fields are under «+ Filter».
const COMMON = ['host', 'env']

// The feed's fields as filters of the bar: the known ones, then every tag
// the server counted or a link names.
export const facetFilters = (
  filters: FeedFilter[],
  counts: FacetCounts,
  status: ListStatus
): BarFilter[] => {
  const tags = [...new Set([...Object.keys(counts), ...filters.map((f) => f.key)])].filter(isTagKey)
  const fields = [
    ...FACET_FIELDS,
    ...tags
      .sort()
      .map((key) => ({ key, label: `Tag: ${facetLabel(key)}`, sentBy: 'Sentry, Profiler' }))
  ]
  const valuesOf = (key: string, not: boolean) =>
    filters.filter((f) => f.key === key && f.not === not).map((f) => f.value)

  return fields.map(({ key, label, sentBy }) => ({
    id: key,
    label,
    kind: 'multi',
    options: counts[key] ?? [],
    value: valuesOf(key, false),
    not: valuesOf(key, true),
    rare: !COMMON.includes(key),
    hint: sentBy,
    canExclude: true,
    canType: true,
    status
  }))
}

// The feed filters after a change of some fields; the others stay in place.
export const withFacets = (
  filters: FeedFilter[],
  changed: Record<string, FilterState>
): FeedFilter[] => [
  ...filters.filter((f) => !(f.key in changed)),
  ...Object.entries(changed).flatMap(([key, { value, not }]) => [
    ...value.map((v) => ({ key, value: v, not: false })),
    ...not.map((v) => ({ key, value: v, not: true }))
  ])
]
