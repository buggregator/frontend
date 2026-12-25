import type { SMTP, SMTPUser } from '../types'

// What the letter of a feed card says.

export type LetterPeople = { name: string; email: string; more: number }

/** The first of the people; an address without a name stands for the name. */
export const letterPeople = (list?: SMTPUser[] | null): LetterPeople | null => {
  if (!list?.length) return null
  const [{ name, email }] = list
  return { name: name || email, email: name ? email : '', more: list.length - 1 }
}

/** Refused before the mail itself came: there is no subject to show. */
export const letterTitle = ({ subject, attempt, to }: SMTP): string => {
  if (subject) return subject
  if (!attempt) return 'No subject'
  return ['Attempt', letterPeople(to)?.name].filter(Boolean).join(' to ')
}

export const letterText = ({ excerpt, text }: SMTP): string => (excerpt ?? text ?? '').trim()

/** Why there is no text; '' when an older server does not say. */
export const noTextNote = (payload: SMTP): string => {
  if (payload.attempt) return 'Stopped before the letter itself was sent.'
  if (payload.has_html || payload.html) return 'No text in this mail, only HTML.'
  return payload.has_html === undefined ? '' : 'No text in this mail.'
}
