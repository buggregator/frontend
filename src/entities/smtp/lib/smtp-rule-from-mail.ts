import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { SMTP, SmtpRuleInput } from '../types'
import { emptyRule } from './smtp-rule'

// «Make rule from this mail» (#531): the mail page opens the Rules tab with a
// new rule whose sender and recipient come from the mail. The mail travels in
// the address, so a reload keeps the draft.

export const SMTP_RULES_PATH = '/smtp/rules'

export type MailRuleSeed = {
  uuid: string
  subject: string
  from: string
  to: string
  project: string
}

const localPart = (email: string) => email.split('@')[0]?.replace(/[^a-z0-9-]+/gi, '-').toLowerCase() ?? ''

/** The seed of a rule from a mail: its sender and its first (or first refused) recipient. */
export const mailRuleSeed = (uuid: string, payload: Partial<SMTP>, project?: string | null): MailRuleSeed => ({
  uuid,
  subject: payload.subject ?? '',
  from: payload.from?.[0]?.email ?? '',
  to: payload.rejected_recipients?.[0]?.email ?? payload.to?.[0]?.email ?? '',
  project: project ?? ''
})

/** Where «Make rule from this mail» goes. */
export const mailRuleLink = (seed: MailRuleSeed): { path: string; query: LocationQueryRaw } => ({
  path: SMTP_RULES_PATH,
  query: {
    from_mail: seed.uuid,
    ...(seed.subject ? { subject: seed.subject } : {}),
    ...(seed.from ? { from: seed.from } : {}),
    ...(seed.to ? { to: seed.to } : {}),
    ...(seed.project ? { project: seed.project } : {})
  }
})

const one = (v: LocationQuery[string]): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? ''))

/** The seed back from the Rules tab's address; null when it opens without a mail. */
export const seedFromQuery = (query: LocationQuery): MailRuleSeed | null => {
  const uuid = one(query.from_mail)
  if (!uuid) return null
  return {
    uuid,
    subject: one(query.subject),
    from: one(query.from),
    to: one(query.to),
    project: one(query.project)
  }
}

/**
 * The new rule: stage RCPT TO, sender and recipient as exact addresses. The
 * person then picks the stage and the reply.
 */
export const ruleFromMail = (seed: MailRuleSeed): SmtpRuleInput => {
  const conditions: SmtpRuleInput['conditions'] = []
  if (seed.from) conditions.push({ field: 'from', op: 'equals', value: seed.from })
  if (seed.to) conditions.push({ field: 'to', op: 'equals', value: seed.to })
  const name = [localPart(seed.from), localPart(seed.to)].filter(Boolean).join('-to-')
  return {
    ...emptyRule(seed.project),
    name,
    stage: 'rcpt',
    conditions,
    reply: { code: 452, enhanced: '4.2.2', message: 'Mailbox full' }
  }
}
