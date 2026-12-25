import { findCode, linkSpans, spansOf, type MessageCode, type TextSpan } from '@/shared/lib/message-text/message-code'
import type { SmsPayload } from '../types'
import { countParts, plainVersion, type PlainText, type SmsParts } from './sms-parts'

// What the text of an SMS tells for sure. Nothing here is a guess about the
// phone or the operator.

// service: a Twilio Messaging Service, the sender it picks is not known here.
// address: a channel in front, «whatsapp:+1…».
export type SenderKind = 'none' | 'name' | 'number' | 'service' | 'address'

export type SmsCode = MessageCode

export type SmsFacts = {
  count: SmsParts
  plain: PlainText | null
  code: SmsCode | null
  links: string[]
  // Variables the app left in the text: {{ name }}, ${name}, :name.
  unfilled: string[]
  sender: SenderKind
}

export const SENDER_NAME_MAX = 11

// Bounded, so that a long text of open braces stays quick to read. «:name» is
// Laravel's; a time (14:00) and an emoji name (:smile:) are not variables.
export const UNFILLED = /\{\{[^{}\n]{1,80}\}\}|\$\{[^{}\n]{1,80}\}|(?<![\w:/]):[a-z][a-z0-9_]{1,40}(?![\w:-])/g

export const unfilledSpans = (text: string): TextSpan[] => spansOf(text, UNFILLED)

export const senderKind = (from: string): SenderKind => {
  const sender = from.trim()
  if (!sender) return 'none'
  if (/^MG[0-9a-f]{32}$/i.test(sender)) return 'service'
  if (/^[a-z]+:\S/i.test(sender)) return 'address'
  return /\p{L}/u.test(from) ? 'name' : 'number'
}

export const smsFacts = ({ from, message }: Pick<SmsPayload, 'from' | 'message'>): SmsFacts => {
  const text = message ?? ''
  const count = countParts(text)
  const textOf = ({ start, end }: TextSpan) => text.slice(start, end)

  return {
    count,
    plain: plainVersion(text, count),
    code: findCode(text),
    links: linkSpans(text).map(textOf),
    unfilled: [...new Set(unfilledSpans(text).map(textOf))],
    sender: senderKind(from ?? '')
  }
}

/** Plain characters would make the SMS cheaper. */
export const savesParts = ({ plain, count }: SmsFacts) => !!plain && plain.parts < count.parts

/** «From|MessagingServiceSid»: either field would do. */
export const missingFieldName = (warning: string) => warning.split('|').join(' or ')
