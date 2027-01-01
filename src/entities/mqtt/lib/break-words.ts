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
  // 0 is a normal end, in 5.0 only.
  if (by !== 'broker' || !code || isUnreached(reason)) return false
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

/**
 * Why a connection ended, as far as anybody can know. `keepAlive` is of the newest
 * connection; `isOfNewest`: this break ended that one, not one before it.
 */
export const breakWords = (b: MqttBreak, keepAlive: number | null | undefined, isOfNewest: boolean): BreakWords => {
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
    const silent = `Before that the connection was silent for ${formatDuration(b.silent_ms, { unit: 'ms', style: 'compact' })}`
    lines.push(`${silent}${isOfNewest ? ', though the app promised' : '. Now the app promises'} a sign of life every ${keepAlive} s.`)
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

/** The newest connection is over, and the newest break is its end. */
export const isNewestBroken = (detail: Pick<MqttClientDetail, 'client' | 'breaks'>) =>
  detail.client.state === 'offline' && clientEnd(detail) !== 'goodbye'

// As the server counts a loop: three connections within it, clean goodbyes too.
const LOOP_MS = 60_000

const loopTrouble = ({ client, link, breaks: [last] }: MqttClientDetail): BreakWords => {
  const title = 'It connects again and again'
  const several = client.addresses.length > 1 ? ['It comes from several addresses: two apps may have the same client name.'] : []
  // An older break is not why it loops now.
  if (!last || Date.parse(last.at) < Date.parse(client.last_at) - LOOP_MS) return { title, tag: '', lines: several }
  const words = breakWords(last, link?.keep_alive_s, false)
  return { ...words, title: `${title}. ${words.title}.`, lines: [...words.lines, ...several] }
}

/** The one thing to know about a client, over everything else. */
export const clientTrouble = (detail: MqttClientDetail): BreakWords | null => {
  if (detail.client.state === 'loop') return loopTrouble(detail)
  if (!isNewestBroken(detail)) return null
  const last = detail.breaks[0]
  return isSignInRefused(last) || isUnreached(last.reason) ? breakWords(last, detail.link?.keep_alive_s, true) : null
}
