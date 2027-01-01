import { useFormats } from '@/shared/lib/formats'
import type { MqttBreak, MqttClientDetail } from '../types'
import { codeHelp, codeTag, codeText } from './code-words'

const { formatDuration } = useFormats()

// The server's words for a broker that was not reached.
const UNREACHED: Record<string, string> = {
  broker_refused: 'connection refused',
  broker_timeout: 'no answer in time',
  broker_unknown_host: 'no such host'
}

export const isUnreached = (reason: string | null | undefined) => !!reason && reason in UNREACHED

type Ended = Pick<MqttBreak, 'by' | 'code' | 'reason'> & { before?: MqttBreak['before'] }

/** The connection ended at the sign-in: the app was never let in. */
export const isSignInRefused = ({ by, code, reason, before = [] }: Ended) => {
  if (by !== 'broker' || code === null || isUnreached(reason)) return false
  // Before 5.0 a broker has codes only for the sign-in.
  return code < 0x80 || before.some((p) => p.type === 'CONNACK' && p.bad)
}

export const breakTitle = (ended: Ended) => {
  const { by, code, reason } = ended
  if (isUnreached(reason)) return 'The broker could not be reached'
  if (isSignInRefused(ended)) return 'The broker did not let the app in'
  if (by === 'network') return 'The app was gone without a goodbye'
  return code === null ? 'The broker closed the connection and gave no reason' : 'The broker closed the connection'
}

export type BreakWords = { title: string; tag: string; lines: string[] }

/** Why a connection ended, as far as anybody can know. */
export const breakWords = (b: MqttBreak, keepAlive: number | null | undefined): BreakWords => {
  const lines: string[] = []
  const unreached = UNREACHED[b.reason ?? '']
  if (unreached) lines.push(`Buggregator found no broker at its address: ${unreached}. It told the app «server unavailable».`)
  else {
    if (b.code) lines.push([`${codeText(b.code)}.`, codeHelp(b.code, isSignInRefused(b))].filter(Boolean).join(' '))
    if (b.reason) lines.push(`The broker says: «${b.reason}»`)
    if (b.by === 'network') lines.push('It stopped or crashed, or the network between was cut.')
  }
  const isLong = !!keepAlive && b.silent_ms > keepAlive * 1000
  if (isLong) {
    lines.push(`Before that the connection was silent for ${formatDuration(b.silent_ms, { unit: 'ms', style: 'compact' })}, though the app promised a sign of life every ${keepAlive} s.`)
  }
  if (b.will_sent) lines.push('The broker then sent its will to those who listen.')
  return { title: breakTitle(b), tag: b.code && !unreached ? codeTag(b.code) : '', lines }
}

/** How the last connection of a client that is not connected ended. */
export const clientEnd = ({ client, breaks: [last] }: Pick<MqttClientDetail, 'client' | 'breaks'>) => {
  // A later goodbye moved `since` past the last break.
  if (!last || Date.parse(last.at) < Date.parse(client.since)) return 'goodbye'
  return isSignInRefused(last) ? 'refused' : 'lost'
}

/** The one thing to know about a client, over everything else. */
export const clientTrouble = ({ client, link, breaks }: MqttClientDetail): BreakWords | null => {
  const last = breaks[0]
  if (!last || client.state === 'online') return null
  if (client.state === 'offline' && clientEnd({ client, breaks }) === 'goodbye') return null
  const words = breakWords(last, link?.keep_alive_s)
  if (client.state !== 'loop') return isSignInRefused(last) || isUnreached(last.reason) ? words : null
  const several = client.addresses.length > 1 ? ['It comes from several addresses: two apps may have the same client name.'] : []
  return { ...words, title: `It connects again and again. ${words.title}.`, lines: [...words.lines, ...several] }
}
