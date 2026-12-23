import type { NotificationState, PhoneOs } from './phone'
import type { SmsFacts } from './sms-facts'
import type { PhoneHistory } from './use-phone-history'

export type Caption = { text: string; tone?: 'good' | 'warn' }

const NOTHING: Caption[] = [{ text: 'Nothing to show.' }]

const lettersIn = (text: string) => [...text].length

/** «About 57 of 139 characters fit. The code is cut off.»; empty while not measured. */
export const cutCaption = (message: string, { code, links }: SmsFacts, cut: number | undefined): Caption[] => {
  if (!message) return NOTHING
  if (cut === undefined) return []

  const isWhole = cut >= message.length
  const captions: Caption[] = [
    {
      text: isWhole
        ? 'The whole text fits.'
        : `About ${lettersIn(message.slice(0, cut))} of ${lettersIn(message)} characters fit.`
    }
  ]
  if (code) {
    captions.push(
      code.at + code.value.length <= cut
        ? { text: 'The code is visible.', tone: 'good' }
        : { text: 'The code is cut off.', tone: 'warn' }
    )
  } else if (links.length && message.indexOf(links[0]) + links[0].length > cut) {
    captions.push({ text: 'The link is cut off.', tone: 'warn' })
  }
  return captions
}

export const notificationCaption = (
  message: string,
  facts: SmsFacts,
  os: PhoneOs,
  state: NotificationState,
  cuts: { short?: number; full?: number }
): Caption[] => {
  if (!message) return NOTHING
  if (state !== 'locked') return cutCaption(message, facts, cuts[state])
  if (os === 'ios') return [{ text: 'Usual setting: the text shows after unlocking.' }]
  return [
    { text: facts.code ? 'Android 16 hides a text with a code.' : 'The text is shown, unless the person hid it.' }
  ]
}

/** What the thread holds before this SMS. Nothing is said while it is not known. */
export const threadCaption = (message: string, history: PhoneHistory, before: number): Caption[] => {
  if (history.state === 'loading') return []
  if (history.state === 'failed') return [{ text: 'Could not load earlier SMS.', tone: 'warn' }]
  if (before) return [{ text: `${history.isCut ? 'At least ' : ''}${before} earlier SMS in the same thread.` }]
  if (history.isCut) return []
  return message ? [{ text: 'No earlier SMS from this sender.' }] : NOTHING
}
