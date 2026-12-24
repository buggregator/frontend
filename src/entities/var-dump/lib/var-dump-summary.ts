import { filePlace } from '@/shared/lib/formats/file-place'
import { dumpText } from '@/shared/lib/formats/plain-text'
import type { EventSummary } from '@/shared/types'
import type { VarDump } from '../types'

export const varDumpSummary = ({ payload, context }: VarDump): EventSummary => {
  const value = dumpText(payload?.value) || 'Empty text'
  const label = payload?.label || ''
  const place = filePlace(context?.source?.file, context?.source?.line)
  return {
    kind: 'Dump',
    title: label || value,
    line: ['var_dump', place].filter(Boolean).join(', '),
    mono: !label,
    code: label ? value : undefined,
    // One line of code in a loop: the values differ, the place does not.
    same: place ? `${label} ${place}` : undefined
  }
}
