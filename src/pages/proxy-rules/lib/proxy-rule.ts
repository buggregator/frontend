import type { ProxyRule, ProxyRuleAction, ProxyRuleInput } from '@/entities/http-dump'
import { cleanConditions, delayText, validateRule } from '@/entities/mock-server'

// Mirrors the server's limits and checks (modules/httpdumps/proxy_rules.go),
// so the form can show the error before a round trip; its 422 still wins.
export const MAX_PROXY_DELAY_MS = 60000

export const emptyProxyRule = (): ProxyRuleInput => ({
  name: '',
  host: '',
  method: 'ANY',
  path: '/*',
  conditions: [],
  action: 'respond',
  status: 503,
  headers: { 'Content-Type': 'application/json' },
  body: '',
  template: false,
  seed: 0,
  delay_ms: 0,
  jitter_ms: 0,
  probability: 100,
  enabled: true
})

// A rule that answers nothing comes without an answer: Respond starts from a
// valid one when the form switches to it.
export const toInput = (rule: ProxyRule): ProxyRuleInput => ({
  name: rule.name,
  host: rule.host,
  method: rule.method,
  path: rule.path,
  conditions: (rule.conditions ?? []).map((c) => ({ ...c })),
  action: rule.action,
  status: rule.status || emptyProxyRule().status,
  headers: { ...rule.headers },
  body: rule.body,
  template: rule.template,
  seed: rule.seed,
  delay_ms: rule.delay_ms,
  jitter_ms: rule.jitter_ms,
  probability: rule.probability,
  enabled: rule.enabled
})

export const cleanProxyRule = (rule: ProxyRuleInput): ProxyRuleInput => ({
  ...rule,
  name: rule.name.trim(),
  host: rule.host.trim().toLowerCase(),
  path: rule.path.trim() || '/*',
  conditions: cleanConditions(rule.conditions),
  ...(rule.action === 'respond' ? {} : { status: 0, headers: {}, body: '', template: false, seed: 0 })
})

/** The same rule as an HTTP mock: the checks and the preview are the mocks'. */
export const asMockRule = (rule: ProxyRuleInput) => ({
  project: '',
  name: rule.name,
  method: rule.method,
  path: rule.path.trim() || '/*',
  status: rule.status,
  headers: rule.headers,
  body: rule.body,
  delay_ms: 0,
  enabled: true,
  template: rule.template,
  seed: rule.seed,
  conditions: rule.conditions
})

const inRange = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max

export const validateProxyRule = (rule: ProxyRuleInput): Record<string, string> => {
  const clean = cleanProxyRule(rule)
  const answers = rule.action === 'respond'
  const errors: Record<string, string> = {}
  Object.entries(validateRule({ ...asMockRule(clean), status: 200 })).forEach(([key, text]) => {
    if (text) errors[key] = text
  })
  if (/[/\s@]/.test(clean.host)) {
    errors.host = 'Only the host name, without scheme or path: api.stripe.com or *.stripe.com.'
  }
  if (answers && !inRange(rule.status, 200, 599)) errors.status = 'Status must be between 200 and 599.'
  if (!inRange(rule.delay_ms, 0, MAX_PROXY_DELAY_MS)) {
    errors.delay_ms = `Delay must be between 0 and ${MAX_PROXY_DELAY_MS} ms.`
  }
  if (!inRange(rule.jitter_ms, 0, MAX_PROXY_DELAY_MS)) {
    errors.jitter_ms = `Random extra must be between 0 and ${MAX_PROXY_DELAY_MS} ms.`
  }
  if (!inRange(rule.probability, 1, 100)) errors.probability = 'Chance must be between 1 and 100 %.'
  return errors
}

export const ACTIONS: { value: ProxyRuleAction; label: string; hint: string }[] = [
  { value: 'respond', label: 'Answer', hint: 'The app gets this answer. The real API is not called.' },
  { value: 'pass', label: 'Pass on', hint: 'The real API answers. Add a delay to make it slow.' },
  { value: 'reset', label: 'Drop connection', hint: 'The connection closes without an answer. The real API is not called.' },
  { value: 'timeout', label: 'Never answer', hint: 'The request hangs until the app gives up. The real API is not called.' }
]

/** «api.stripe.com/v1/*»; any host is said in words. */
export const targetText = (rule: Pick<ProxyRule, 'host' | 'path'>): string =>
  rule.host ? `${rule.host}${rule.path === '/*' ? '' : rule.path}` : rule.path === '/*' ? 'any request' : `any host ${rule.path}`

export const answerText = (rule: Pick<ProxyRule, 'action' | 'status'>): string =>
  ({ respond: String(rule.status), pass: 'pass', reset: 'drop', timeout: 'no answer' })[rule.action] ?? rule.action

export const answerTone = (rule: Pick<ProxyRule, 'action' | 'status'>): 'temp' | 'perm' | 'drop' | 'accept' => {
  if (rule.action === 'reset' || rule.action === 'timeout') return 'drop'
  if (rule.action === 'pass' || rule.status < 400) return 'accept'
  return rule.status < 500 ? 'temp' : 'perm'
}

/** «800 ms – 1.8 s»: how long the answer waits; empty without a delay. */
export const ruleDelay = (rule: Pick<ProxyRule, 'delay_ms' | 'jitter_ms'>): string => {
  if (rule.jitter_ms) return `${delayText(rule.delay_ms)} – ${delayText(rule.delay_ms + rule.jitter_ms)}`
  return rule.delay_ms ? delayText(rule.delay_ms) : ''
}

/** «30 %», «2 conditions»: what the list shows after the name. */
export const ruleTags = (rule: ProxyRule): string[] => {
  const n = rule.conditions?.length ?? 0
  return [
    rule.probability < 100 ? `${rule.probability} %` : '',
    n ? `${n} ${n === 1 ? 'condition' : 'conditions'}` : ''
  ].filter(Boolean)
}

const template = (over: Partial<ProxyRuleInput>) => (): ProxyRuleInput => ({ ...emptyProxyRule(), ...over })

// The first rules people try: an API that limits, is slow, drops or hangs.
export const PROXY_RULE_TEMPLATES = [
  {
    id: 'limit',
    title: '429',
    note: 'Too many requests',
    input: template({
      name: 'Rate limit',
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '30' },
      body: '{"error": "Too many requests"}'
    })
  },
  { id: 'slow', title: '+3 s', note: 'A slow API', input: template({ name: 'Slow API', action: 'pass', delay_ms: 3000 }) },
  { id: 'drop', title: 'drop', note: 'Connection lost', input: template({ name: 'Connection lost', action: 'reset' }) },
  { id: 'hang', title: 'no answer', note: 'The app must time out', input: template({ name: 'No answer', action: 'timeout' }) }
]
