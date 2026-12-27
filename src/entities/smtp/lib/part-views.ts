import type { SegmentedOption } from '@/shared/ui'

// A version of the body, drawn or as it came.
export type PartView = 'preview' | 'source'

export const PART_VIEWS: SegmentedOption<PartView>[] = [
  { value: 'preview', label: 'Preview' },
  { value: 'source', label: 'Source' }
]
