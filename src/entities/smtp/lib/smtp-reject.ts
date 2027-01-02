import { setDuration } from '@/shared/lib/formats/duration-kinds'
import type { SMTP, SmtpRejection, SmtpStage } from '../types'
import { STAGE_SHORT } from './smtp-stages'

// What an SMTP mock rule did to a stored mail (#531), from the payload the
// server stores (rejected / attempt / rejected_recipients).

export type SmtpRejectKind = 'rejected' | 'partial' | 'dropped'

export type SmtpRejectInfo = {
  kind: SmtpRejectKind
  // the label: «rejected 451 · DATA», «1 of 3 rejected · 452 RCPT», «dropped · DATA»
  label: string
  // the same in two lines, for the rubber mark: «rejected» over «451 · DATA»
  mark: { word: string; step: string }
  // the reply the client got: «451 4.3.0 Try again later»; '' for a drop
  reply: string
  stage: SmtpStage
  // no body: a rule stopped the mail before DATA
  attempt: boolean
  ruleId: string
  ruleName: string
  // recipients a rule refused at RCPT TO, lower case
  refused: Set<string>
}

type RejectSource = Pick<SMTP, 'rejected' | 'attempt' | 'rejected_recipients' | 'to' | 'cc'> & {
  // the server stores Bcc as plain addresses: accepted envelope recipients
  // that are not in the headers
  bcc?: Array<string | { email: string }>
}

const emailOf = (a: string | { email?: string }) => (typeof a === 'string' ? a : (a.email ?? ''))

/** Everyone the client asked to send to: To, Cc, Bcc and the refused ones, unique. */
export const envelopeCount = (p: RejectSource): number =>
  new Set(
    [...(p.to ?? []), ...(p.cc ?? []), ...(p.bcc ?? []), ...(p.rejected_recipients ?? [])]
      .map((a) => emailOf(a).trim().toLowerCase())
      .filter(Boolean)
  ).size

export const rejectionReply = (r: Pick<SmtpRejection, 'action' | 'code' | 'enhanced' | 'message'>): string =>
  r.action === 'disconnect' ? '' : [r.code, r.enhanced, r.message].filter(Boolean).join(' ')

/** null for a mail no rule touched. */
export const smtpRejectInfo = (payload: RejectSource | null | undefined): SmtpRejectInfo | null => {
  if (!payload) return null
  const refusedList = payload.rejected_recipients ?? []
  const main = payload.rejected ?? refusedList[0]
  if (!main) return null

  const refused = new Set(refusedList.map((r) => r.email.toLowerCase()))
  const base = {
    reply: rejectionReply(main),
    stage: main.stage,
    attempt: !!payload.attempt,
    ruleId: main.rule_id,
    ruleName: main.rule_name,
    refused
  }

  const step = STAGE_SHORT[main.stage]
  if (main.action === 'disconnect') {
    return { ...base, kind: 'dropped', label: `dropped · ${step}`, mark: { word: 'dropped', step } }
  }

  const code = main.code ? `${main.code} ` : ''
  const markStep = main.code ? `${main.code} · ${step}` : step

  // A received mail (no rejected, no attempt) with refused recipients: the
  // server took it for at least one other recipient, so it is always partial.
  if (!payload.rejected && !payload.attempt && refusedList.length) {
    const total = Math.max(envelopeCount(payload), refusedList.length + 1)
    const word = `${refusedList.length} of ${total} rejected`
    return { ...base, kind: 'partial', label: `${word} · ${code}${step}`, mark: { word, step: markStep } }
  }

  return { ...base, kind: 'rejected', label: `rejected ${code}· ${step}`, mark: { word: 'rejected', step: markStep } }
}

export type SmtpTalkLine = {
  who: 'C' | 'S'
  text: string
  // the line where the rule answered
  hit?: boolean
}

type TalkInput = {
  stage: SmtpStage
  action: 'reply' | 'disconnect' | 'accept'
  reply: string
  from?: string
  to?: string
  delayMs?: number
  // no greeting (220, EHLO): the mail page shows the envelope part only
  short?: boolean
}

/**
 * A short SMTP dialogue up to the step a rule answered, its reply marked:
 * what the client app sees. Addresses fall back to placeholders.
 */
export const smtpTalk = ({ stage, action, reply, from, to, delayMs, short }: TalkInput): SmtpTalkLine[] => {
  const lines: SmtpTalkLine[] = short
    ? []
    : [
        { who: 'S', text: '220 buggregator ESMTP' },
        { who: 'C', text: 'EHLO app.local' },
        { who: 'S', text: '250 OK' }
      ]
  const steps: { id: SmtpStage; cmd: string; ok: string }[] = [
    { id: 'auth', cmd: 'AUTH PLAIN …', ok: '235 2.7.0 Authentication succeeded' },
    { id: 'mail', cmd: `MAIL FROM:<${from || 'sender@example.com'}>`, ok: '250 OK' },
    { id: 'rcpt', cmd: `RCPT TO:<${to || 'user@example.com'}>`, ok: '250 OK' },
    { id: 'data', cmd: 'DATA … .', ok: '250 OK: queued' }
  ]
  // AUTH only when a rule answers it: a client may send none.
  for (const step of steps.filter((x) => x.id !== 'auth' || stage === 'auth')) {
    lines.push({ who: 'C', text: step.cmd })
    if (step.id !== stage) {
      lines.push({ who: 'S', text: step.ok })
      continue
    }
    const wait = delayMs ? `(waits ${setDuration(delayMs)}) ` : ''
    if (action === 'disconnect') {
      lines.push({ who: 'S', text: `${wait}connection closed`, hit: true })
    } else if (action === 'accept') {
      lines.push({ who: 'S', text: `${wait}${step.ok}`, hit: true })
    } else {
      lines.push({ who: 'S', text: `${wait}${reply}`, hit: true })
    }
    break
  }
  return lines
}
