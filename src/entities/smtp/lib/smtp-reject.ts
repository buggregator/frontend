import type { SMTP, SmtpRejection, SmtpStage } from '../types'
import { STAGE_SHORT } from './smtp-rule'

// What an SMTP mock rule did to a stored mail (#531), from the payload the
// server stores (rejected / attempt / rejected_recipients).

export type SmtpRejectKind = 'rejected' | 'partial' | 'dropped'

export type SmtpRejectInfo = {
  kind: SmtpRejectKind
  // the label: «rejected 451 · DATA», «1 of 3 rejected · 452 RCPT», «dropped · DATA»
  label: string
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

type RejectSource = Pick<SMTP, 'rejected' | 'attempt' | 'rejected_recipients' | 'to'>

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

  if (main.action === 'disconnect') {
    return { ...base, kind: 'dropped', label: `dropped · ${STAGE_SHORT[main.stage]}` }
  }

  const code = main.code ? `${main.code} ` : ''

  // Some recipients refused at RCPT, the mail still went on to the others.
  const total = payload.to?.length ?? 0
  if (!payload.rejected && !payload.attempt && refusedList.length && total > refusedList.length) {
    return {
      ...base,
      kind: 'partial',
      label: `${refusedList.length} of ${total} rejected · ${code}${STAGE_SHORT[main.stage]}`
    }
  }

  return { ...base, kind: 'rejected', label: `rejected ${code}· ${STAGE_SHORT[main.stage]}` }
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
    const wait = delayMs ? `(waits ${delayMs >= 1000 ? `${delayMs / 1000} s` : `${delayMs} ms`}) ` : ''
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
