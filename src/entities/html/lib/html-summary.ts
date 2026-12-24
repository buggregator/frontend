import { previewText } from '@/shared/lib/formats/preview-text'
import type { EventSummary } from '@/shared/types'
import type { HtmlPayload } from '../types'
import { htmlSize, htmlTitle } from './html-event'

export const htmlSummary = (payload: HtmlPayload): EventSummary => ({
  kind: 'HTML page',
  title: htmlTitle(payload),
  line: [htmlSize(payload), previewText(payload.text)].filter(Boolean).join(', ')
})
