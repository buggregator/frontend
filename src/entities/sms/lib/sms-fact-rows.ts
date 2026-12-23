import type { SmsPayload } from '../types'
import { PHONES, type PhoneOs } from './phone'
import { SENDER_NAME_MAX, savesParts, type SmsFacts } from './sms-facts'
import { invisibleName } from './sms-parts'
import type { TextCuts } from './text-cut'

// The strip of facts: what each one is called and says. Text with characters
// of the SMS in it comes in pieces, `code` marks them.

export type FactPiece = string | { code: string }

export type FactRow = {
  key: 'length' | 'encoding' | 'code' | 'link' | 'sender'
  title: string
  value: string
  warn: boolean
  text: FactPiece[]
  // How full each part is.
  bars?: number[]
  copy?: string
  open?: string
}

const MAX_BARS = 10
const MAX_NAMED = 3

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const lengthRow = (facts: SmsFacts): FactRow => {
  const { count } = facts
  const row = { key: 'length', title: 'Length', warn: savesParts(facts) } as const
  if (!count.parts) return { ...row, value: 'Empty', text: ['The request has no text.'] }

  const size =
    count.units === count.characters
      ? plural(count.characters, 'character')
      : `${plural(count.characters, 'character')}, sent as ${count.units}`
  return {
    ...row,
    value: plural(count.parts, 'part'),
    text: [`${size}. ${count.perPart} fit in ${count.parts > 1 ? 'each part' : 'one part'}, ${count.left} left.`],
    bars: count.parts > 1 && count.parts <= MAX_BARS ? count.fill : undefined
  }
}

/** Characters in quotes of their own, those nobody sees by name. */
const named = (characters: string[]): FactPiece[] => {
  const seen = characters.filter((c) => !invisibleName(c)).join(' ')
  const names = characters.flatMap((c) => invisibleName(c) ?? []).join(', ')
  return [...(seen ? [{ code: seen }] : []), ...(seen && names ? [', '] : []), ...(names ? [names] : [])]
}

const encodingText = ({ count, plain }: SmsFacts): FactPiece[] => {
  if (!count.parts) return ['Nothing to encode.']
  if (!count.unicode) return ['Every character is in the basic SMS alphabet.']
  if (!plain && count.foreign.length > MAX_NAMED) return ['Characters outside the basic SMS alphabet.']

  const more = count.foreign.length - MAX_NAMED
  const because: FactPiece[] = ['Because of ', ...named(count.foreign.slice(0, MAX_NAMED)), more > 0 ? ` and ${more} more.` : '.']
  if (!plain) return because
  return [...because, ' With ', ...named(plain.replacements), ` instead: ${plural(plain.parts, 'part')}.`]
}

const encodingRow = (facts: SmsFacts): FactRow => ({
  key: 'encoding',
  title: 'Encoding',
  value: !facts.count.parts ? 'None' : facts.count.unicode ? 'Unicode' : 'GSM-7',
  warn: savesParts(facts),
  text: encodingText(facts)
})

const codeRow = ({ code }: SmsFacts, cuts: TextCuts): FactRow => {
  const row = { key: 'code', title: 'Code' } as const
  if (!code) return { ...row, value: 'No code', warn: false, text: ['No one-time code found in the text.'] }

  const measured = (Object.keys(PHONES) as PhoneOs[]).filter((os) => cuts[os].short !== undefined)
  const cutOn = measured.filter((os) => code.at + code.value.length > cuts[os].short!)
  const seen = cutOn.length
    ? `Likely cut off in the notification on ${cutOn.map((os) => PHONES[os].name).join(' and ')}. `
    : measured.length
      ? 'Visible in the notification. '
      : ''
  return {
    ...row,
    value: code.value,
    warn: cutOn.length > 0,
    copy: code.value,
    text: [`${seen}${code.site ? `Tied to ${code.site}.` : 'Not tied to a site.'}`]
  }
}

const linkRow = ({ links }: SmsFacts): FactRow => {
  const row = { key: 'link', title: 'Link' } as const
  if (!links.length) return { ...row, value: 'No links', warn: false, text: ['No http or https link in the text.'] }

  const open = links.filter((link) => /^http:/i.test(link)).length
  return {
    ...row,
    value: plural(links.length, 'link'),
    warn: open > 0,
    open: links[0],
    text: [
      !open
        ? `${links.length > 1 ? 'All open' : 'Opens'} over https.`
        : links.length > 1
          ? `${open} of ${links.length} over http, not https.`
          : 'Opens over http, not https.'
    ]
  }
}

const senderRow = ({ sender }: SmsFacts, { from, message }: Pick<SmsPayload, 'from' | 'message'>): FactRow => {
  const row = { key: 'sender', title: 'Sender' } as const
  if (sender === 'none') return { ...row, value: 'Missing', warn: true, text: ['The request has no sender.'] }
  if (sender === 'number') {
    return { ...row, value: 'Phone number', warn: false, text: ['Shown as a number until it is in contacts.'] }
  }

  if (sender === 'service') {
    return { ...row, value: 'Messaging Service', warn: false, text: ['Twilio picks the sender from this Messaging Service.'] }
  }
  if (sender === 'address') {
    const channel = from.trim().split(':')[0]
    return { ...row, value: 'Channel address', warn: false, text: ['Sent through ', { code: channel }, ', not as a plain SMS.'] }
  }

  const length = [...from.trim()].length
  const isLong = length > SENDER_NAME_MAX
  const asksReply = /\breply\b/i.test(message ?? '')
  return {
    ...row,
    value: `Name, ${length} of ${SENDER_NAME_MAX}`,
    warn: isLong || asksReply,
    text: [
      isLong
        ? `Too long: a name can have ${SENDER_NAME_MAX} characters.`
        : asksReply
          ? 'The text asks to reply, but a name can’t get replies.'
          : 'Nobody can reply to a name.'
    ]
  }
}

export const smsFactRows = (
  payload: Pick<SmsPayload, 'from' | 'message'>,
  facts: SmsFacts,
  cuts: TextCuts
): FactRow[] => [
  lengthRow(facts),
  encodingRow(facts),
  codeRow(facts, cuts),
  linkRow(facts),
  senderRow(facts, payload)
]
