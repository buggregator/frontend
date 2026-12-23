import { ApiError } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import { createRulesOn, useRuleApi, useRuleList, type RuleListState } from '@/shared/lib/rules'
import type { ServerEvent } from '@/shared/types'
import type { SMTP, SmtpRule, SmtpRuleInput } from '../types'
import { cleanRule, toInput } from './smtp-rule'

// SMTP mock rules (#531) over /api/smtp/rules (server modules/smtp/rules_api.go):
// list, create, update, delete, order. Config rules come first, read-only.

const BASE = `${REST_API_URL}/api/smtp/rules`

export { ApiError as SmtpRuleApiError }

export const useSmtpRulesApi = () => useRuleApi<SmtpRule, SmtpRuleInput>(BASE)

// The enabled rules, for the «Rules · 3 on» tab of the SMTP section.
const rulesOn = createRulesOn(() => useSmtpRulesApi().list())
export const smtpRulesOn = rulesOn.on
export const loadSmtpRulesOn = rulesOn.load

export type SmtpRulesState = RuleListState

export const useSmtpRules = () =>
  useRuleList<SmtpRule, SmtpRuleInput>({ api: useSmtpRulesApi(), toInput, clean: cleanRule, on: smtpRulesOn })

/** How many stored mails each rule answered (the server keeps no counter). */
export const ruleHits = (events: ServerEvent<unknown>[]): Map<string, number> => {
  const hits = new Map<string, number>()
  const add = (id?: string) => id && hits.set(id, (hits.get(id) ?? 0) + 1)
  for (const e of events) {
    if (e.type !== 'smtp') continue
    const p = (e.payload ?? {}) as Partial<SMTP>
    const ids = new Set<string>()
    if (p.rejected?.rule_id) ids.add(p.rejected.rule_id)
    for (const r of p.rejected_recipients ?? []) ids.add(r.rule_id)
    ids.forEach(add)
  }
  return hits
}

/** The newest mails a rule answered: the Rules tab shows them with no rule open. */
export const recentReplies = (events: ServerEvent<unknown>[], limit = 20): ServerEvent<Partial<SMTP>>[] =>
  (events as ServerEvent<Partial<SMTP>>[])
    .filter((e) => e.type === 'smtp' && (e.payload?.rejected || e.payload?.rejected_recipients?.length))
    .slice(0, limit)
