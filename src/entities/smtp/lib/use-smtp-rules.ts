import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { REST_API_URL } from '@/shared/lib/io'
import { useProfileStore } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import type { SMTP, SmtpRule, SmtpRuleErrors, SmtpRuleInput } from '../types'
import { cleanRule, toInput } from './smtp-rule'

// SMTP mock rules (#531) over /api/smtp/rules (server modules/smtp/rules_api.go):
// list, create, update, delete, order. Config rules come first, read-only.

const BASE = `${REST_API_URL}/api/smtp/rules`

export class SmtpRuleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    // field → message of a 422
    readonly fields: SmtpRuleErrors = {}
  ) {
    super(message)
    this.name = 'SmtpRuleApiError'
  }
}

export const useSmtpRulesApi = () => {
  const { token } = storeToRefs(useProfileStore())

  const request = async <T>(url: string, method = 'GET', payload?: unknown): Promise<T> => {
    const headers: Record<string, string> = { 'X-Auth-Token': token.value }
    if (payload !== undefined) headers['Content-Type'] = 'application/json'
    let res: Response
    try {
      res = await fetch(url, {
        method,
        headers,
        body: payload === undefined ? undefined : JSON.stringify(payload)
      })
    } catch {
      throw new SmtpRuleApiError('The server cannot be reached', 0)
    }
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      throw new SmtpRuleApiError(body?.message || `Request failed: ${res.status}`, res.status, body?.errors || {})
    }
    return body as T
  }

  return {
    list: () => request<{ data: SmtpRule[] }>(BASE).then(({ data }) => data ?? []),
    create: (rule: SmtpRuleInput) => request<SmtpRule>(BASE, 'POST', rule),
    update: (id: string, rule: SmtpRuleInput) => request<SmtpRule>(`${BASE}/${encodeURIComponent(id)}`, 'PUT', rule),
    remove: (id: string) => request<{ status: boolean }>(`${BASE}/${encodeURIComponent(id)}`, 'DELETE'),
    reorder: (ids: string[]) =>
      request<{ data: SmtpRule[] }>(`${BASE}/order`, 'POST', { ids }).then(({ data }) => data ?? [])
  }
}

// The enabled rules, for the «Rules · 3 on» tab of the SMTP section: one
// answer per page load, kept fresh by the Rules tab. null: not known (an
// older server, or not loaded yet).
export const smtpRulesOn = ref<number | null>(null)
let countPending: Promise<void> | null = null

export const loadSmtpRulesOn = (): Promise<void> => {
  if (countPending) return countPending
  if (smtpRulesOn.value !== null) return Promise.resolve()
  const api = useSmtpRulesApi()
  countPending = api
    .list()
    .then((list) => {
      smtpRulesOn.value = list.filter((r) => r.enabled).length
    })
    .catch(() => {
      smtpRulesOn.value = null
    })
    .finally(() => {
      countPending = null
    })
  return countPending
}

// loading → ready | error; unsupported: an older server without the route (404).
export type SmtpRulesState = 'loading' | 'ready' | 'error' | 'unsupported'

export const useSmtpRules = () => {
  const api = useSmtpRulesApi()

  const rules = ref<SmtpRule[]>([])
  const state = ref<SmtpRulesState>('loading')

  const configRules = computed(() => rules.value.filter((r) => r.read_only))
  const ownRules = computed(() => rules.value.filter((r) => !r.read_only))
  const enabledCount = computed(() => rules.value.filter((r) => r.enabled).length)
  watch(enabledCount, (n) => {
    if (state.value === 'ready') smtpRulesOn.value = n
  })

  const load = async () => {
    state.value = 'loading'
    try {
      rules.value = await api.list()
      state.value = 'ready'
      smtpRulesOn.value = enabledCount.value
    } catch (e) {
      state.value = e instanceof SmtpRuleApiError && e.status === 404 ? 'unsupported' : 'error'
    }
  }

  const save = async (id: string | null, input: SmtpRuleInput): Promise<SmtpRule> => {
    const body = cleanRule(input)
    const rule = id ? await api.update(id, body) : await api.create(body)
    rules.value = await api.list()
    return rule
  }

  const remove = async (id: string) => {
    await api.remove(id)
    rules.value = rules.value.filter((r) => r.id !== id)
  }

  const toggle = async (rule: SmtpRule) => {
    if (rule.read_only) return
    const updated = await api.update(rule.id, { ...toInput(rule), enabled: !rule.enabled })
    rules.value = rules.value.map((r) => (r.id === rule.id ? updated : r))
  }

  // One place up (-1) or down (+1) among the editable rules.
  const move = async (id: string, delta: -1 | 1) => {
    const ids = ownRules.value.map((r) => r.id)
    const from = ids.indexOf(id)
    const to = from + delta
    if (from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ...ids.splice(from, 1))
    rules.value = await api.reorder(ids)
  }

  return { rules, state, configRules, ownRules, enabledCount, load, save, remove, toggle, move }
}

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
