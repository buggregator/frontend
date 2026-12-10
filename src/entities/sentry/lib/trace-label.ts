import { formatDuration } from '@/shared/lib/formats/format-duration'

// «1 span», «4 spans» (#9237: the list said «1 spans»).
export const spansLabel = (n: number) => `${n} ${n === 1 ? 'span' : 'spans'}`

// The trace link in an exception header (#9237): «Trace · 4 spans · 2.4 s».
// Parts the server did not send are left out.
export const traceLinkLabel = (spanCount: number, durationMs: number) =>
  [
    'Trace',
    spanCount > 0 ? spansLabel(spanCount) : '',
    durationMs > 0 ? formatDuration(durationMs, { unit: 'ms', style: 'compact' }) : ''
  ]
    .filter(Boolean)
    .join(' · ')
