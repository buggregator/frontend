import { REST_API_URL } from '@/shared/lib/io'
import { createRulesOn, useRuleApi } from '@/shared/lib/rules'
import type { SmtpRule, SmtpRuleInput } from '../types'

// What the tabs of the section show of the rules. The tabs are in the first
// load: the rules themselves (smtp-rule.ts) come with their page.

export const SMTP_RULES_PATH = '/smtp/rules'

export const useSmtpRulesApi = () => useRuleApi<SmtpRule, SmtpRuleInput>(`${REST_API_URL}/api/smtp/rules`)

// The enabled rules, for the «Rules · 3 on» tab of the SMTP section.
const rulesOn = createRulesOn(() => useSmtpRulesApi().list())
export const smtpRulesOn = rulesOn.on
export const loadSmtpRulesOn = rulesOn.load
