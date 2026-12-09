import type { ServerEvent } from '@/shared/types'
import type { SMTP, SmtpRuleCondition, SmtpRuleInput } from '../types'
import { opTakesValue } from './smtp-rule'

// «Would match N of the last 20 mails» (#531, design A): the rule's
// conditions run in the browser against the stored mails, the same way the
// server runs them (rules.go: holds, globMatch). The server has no dry run.
// Headers other than the subject are not in the stored list preview, so a
// header condition cannot be checked here: such rules say so instead.

export const MATCH_SAMPLE = 20

/** Case-insensitive; * is any text (rules.go globMatch). */
export const globMatch = (pattern: string, value: string): boolean => {
  const p = pattern.toLowerCase()
  const s = value.toLowerCase()
  const parts = p.split('*')
  if (parts.length === 1) return p === s
  if (!s.startsWith(parts[0])) return false
  let rest = s.slice(parts[0].length)
  const last = parts[parts.length - 1]
  for (const part of parts.slice(1, -1)) {
    const i = rest.indexOf(part)
    if (i < 0) return false
    rest = rest.slice(i + part.length)
  }
  return rest.endsWith(last)
}

type MailView = { from: string; to: string[]; subject: string }

const valuesOf = (c: SmtpRuleCondition, v: MailView): string[] => {
  switch (c.field) {
    case 'from':
      return v.from ? [v.from] : []
    case 'to':
      return v.to
    case 'subject':
      return v.subject ? [v.subject] : []
  }
  return []
}

export const conditionHolds = (c: SmtpRuleCondition, v: MailView): boolean => {
  const found = valuesOf(c, v)
  if (c.op === 'exists') return found.length > 0
  if (c.op === 'not_exists') return found.length === 0
  const value = (c.value ?? '').toLowerCase()
  const hit = found.some((x) => (c.op === 'contains' ? x.toLowerCase().includes(value) : globMatch(value, x)))
  return c.op === 'not_equals' ? !hit : hit
}

// Bcc comes as plain addresses from the server (accepted envelope recipients
// not in the headers).
const emailOf = (a: string | { email?: string }) => (typeof a === 'string' ? a : (a.email ?? ''))

const mailView = (payload: Partial<SMTP>): MailView => ({
  from: payload.from?.[0]?.email ?? '',
  to: [...(payload.to ?? []), ...(payload.cc ?? []), ...((payload.bcc ?? []) as Array<string | { email?: string }>)]
    .map(emailOf)
    .filter(Boolean),
  subject: payload.subject ?? ''
})

/**
 * Whether a rule would have answered this mail. At RCPT a rule is checked
 * per recipient: one recipient matching is enough. The probability is not
 * rolled: «would match» means «could fire».
 */
export const ruleMatchesMail = (rule: SmtpRuleInput, event: ServerEvent<Partial<SMTP>>): boolean => {
  if (rule.project && rule.project !== (event.project ?? '')) return false
  const view = mailView(event.payload ?? {})
  const envelope = rule.conditions.filter((c) => c.field !== 'to')
  if (!envelope.every((c) => conditionHolds(c, view))) return false
  const recipient = rule.conditions.filter((c) => c.field === 'to')
  if (!recipient.length) return true
  if (rule.stage === 'rcpt') {
    return view.to.some((to) => recipient.every((c) => conditionHolds(c, { ...view, to: [to] })))
  }
  return recipient.every((c) => conditionHolds(c, view))
}

export type SmtpMatchCheck = {
  // the mails checked, newest first
  checked: number
  matched: ServerEvent<Partial<SMTP>>[]
  // a header condition: the browser cannot check it
  unsupported: boolean
}

export const checkRuleAgainstMails = (
  rule: SmtpRuleInput,
  events: ServerEvent<unknown>[],
  limit = MATCH_SAMPLE
): SmtpMatchCheck => {
  const mails = events
    .filter((e) => e.type === 'smtp')
    .slice(0, limit) as ServerEvent<Partial<SMTP>>[]
  const unsupported = rule.conditions.some((c) => c.field === 'header')
  // An unfinished condition (no value yet) checks nothing.
  const usable = {
    ...rule,
    conditions: rule.conditions.filter((c) => !opTakesValue(c.op) || (c.value ?? '').trim() !== '')
  }
  return {
    checked: mails.length,
    unsupported,
    matched: unsupported ? [] : mails.filter((e) => ruleMatchesMail(usable, e))
  }
}
