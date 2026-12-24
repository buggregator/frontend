import { previewText } from '@/shared/lib/formats/preview-text'
import type { EventSummary } from '@/shared/types'
import type { SmsPayload } from '../types'

const NAMES: Record<string, string> = { twilio: 'Twilio', vonage: 'Vonage', plivo: 'Plivo', '46elks': '46elks' }

export const smsSummary = (payload: SmsPayload): EventSummary => ({
  kind: 'SMS',
  title: previewText(payload.message, 200) || 'No text',
  line: [NAMES[payload.gateway] ?? payload.gateway, `to ${payload.to || 'nobody'}`].filter(Boolean).join(', '),
  ...(payload.warnings?.length ? { state: 'check it', tone: 'warn' as const } : {})
})
