import type { FieldOption, ListStatus } from '../types'

// One filter of a FilterBar. The bar draws them in the kit's fixed order,
// whatever the page's: source, choices, pickers, then the rare ones under
// «+ Filter».
// - source: one of a few visible values, «All» first (SegmentedControl);
// - choice: several of a few visible values (ChoiceChips);
// - select: one value of a list; multi: several.
export type BarFilter = {
  id: string
  label: string
  kind: 'source' | 'choice' | 'select' | 'multi'
  options: FieldOption[]
  // source: the number beside «All»; none when nobody counted it.
  allCount?: number | null
  // None: the filter is off.
  value: string[]
  // Values the list must not have (canExclude).
  not?: string[]
  // Under «+ Filter» until it is on. hint: who sends this field.
  rare?: boolean
  hint?: string
  // One value is always picked (the dump sources, each its own page): no «All»,
  // and it is no filter that is on.
  required?: boolean
  canExclude?: boolean
  // A value nobody sent yet may be typed.
  canType?: boolean
  // multi: a new pick replaces the old one (the server takes one value).
  single?: boolean
  // The values come from the server: the bar emits `load` when they are needed.
  status?: ListStatus
  testPrefix?: string
}

export type FilterState = { value: string[]; not: string[] }

// What changed, in one piece: Reset and «Bring filters back» touch many
// filters, and a page with its filters in the URL must write them at once.
export type BarPatch = { search?: string; filters: Record<string, FilterState> }

export const isFilterOn = (f: BarFilter) =>
  !f.required && f.value.length + (f.not?.length ?? 0) > 0
export const stateOf = (f: BarFilter): FilterState => ({ value: f.value, not: f.not ?? [] })
export const OFF: FilterState = { value: [], not: [] }
