import type { SmsPayload } from '../types'
import { senderKind } from './sms-facts'

// The two phones of the SMS page. Each is laid out at its natural width and
// scaled as a whole, so lines break the same at any size on the page.

export type PhoneOs = 'ios' | 'android'
export type PhoneTheme = 'light' | 'dark'
export type NotificationState = 'locked' | 'short' | 'full'

export type PhoneLook = {
  name: string
  width: number
  height: number
  // The width a notification and the list of messages have on the screen.
  notificationWidth: number
  listWidth: number
  // Lines of text before «…». Phones differ: these are the usual ones.
  lines: { short: number; full: number; list: number }
}

export const PHONES: Record<PhoneOs, PhoneLook> = {
  ios: {
    name: 'iPhone',
    width: 390,
    height: 650,
    notificationWidth: 350,
    listWidth: 370,
    lines: { short: 2, full: 14, list: 2 }
  },
  android: {
    name: 'Android',
    width: 412,
    height: 687,
    notificationWidth: 372,
    listWidth: 396,
    lines: { short: 1, full: 14, list: 1 }
  }
}

export const PHONE_OPTIONS = (Object.keys(PHONES) as PhoneOs[]).map((value) => ({
  value,
  label: PHONES[value].name
}))

export const NOTIFICATION_OPTIONS: { value: NotificationState; label: string }[] = [
  { value: 'locked', label: 'Locked' },
  { value: 'short', label: 'Short' },
  { value: 'full', label: 'Full' }
]

// One SMS as the phone shows it.
export type PhoneMessage = {
  id: string
  date: Date | null
  from: string
  message: string
}

export const phoneMessage = (event: { id: string; date: Date | null; payload: SmsPayload }): PhoneMessage => ({
  id: event.id,
  date: event.date,
  from: event.payload.from ?? '',
  message: event.payload.message ?? ''
})

export const senderName = (from: string) =>
  senderKind(from) === 'service' ? 'Sender picked by Twilio' : from.trim() || 'No sender'

/** One SMS to several people comes as «+111, +222». The phone drawn is the first one's. */
export const recipients = (to: string | undefined): string[] => (to ?? '').split(', ').filter(Boolean)

/** Notifications and lists show the text in one run, without its line breaks. */
export const inOneRun = (text: string) => text.replace(/\n/g, ' ')

/** What a locked phone shows instead of the text; null: the text itself. */
export const lockedText = (os: PhoneOs, hasCode: boolean): string | null => {
  if (os === 'ios') return 'Text Message'
  return hasCode ? 'Sensitive notification content hidden' : null
}
