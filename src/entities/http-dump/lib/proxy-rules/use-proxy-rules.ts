import { REST_API_URL } from '@/shared/lib/io'
import { createRulesOn, useRuleApi } from '@/shared/lib/rules'
import type { ServerEvent } from '@/shared/types'
import type { HttpDumpServer, ProxyRule, ProxyRuleAction, ProxyRuleInput } from '../../types'

// HTTP proxy rules (server #11558): the proxy answers, delays or breaks an
// app's outgoing request by rule. The page is pages/proxy-rules; here is what
// the feed and the dump page need too.

export const PROXY_RULES_PATH = '/http-dump/rules'

export const useProxyRulesApi = () => useRuleApi<ProxyRule, ProxyRuleInput>(`${REST_API_URL}/api/proxy/rules`)

// The enabled rules, for the tab. null: an older server, or not known yet.
// Replay and export came with the rules, so it also says whether to offer them.
const rulesOn = createRulesOn(() => useProxyRulesApi().list())
export const proxyRulesOn = rulesOn.on
export const loadProxyRulesOn = rulesOn.load

/** What the rule did, in the words of the dump page and the feed. */
export const RULE_ACTION_TEXT: Record<ProxyRuleAction, string> = {
  respond: 'answered',
  pass: 'passed on',
  reset: 'dropped',
  timeout: 'no answer'
}

type DumpEvent = ServerEvent<Partial<HttpDumpServer>>

/** The newest captured requests a rule acted on. */
export const ruledRequests = (events: ServerEvent<unknown>[]): DumpEvent[] =>
  (events as DumpEvent[]).filter((e) => e.type === 'http-dump' && e.payload?.proxy_rule)

/** How many of them each rule took (the server keeps no counter). */
export const proxyRuleHits = (events: ServerEvent<unknown>[]): Map<string, number> => {
  const hits = new Map<string, number>()
  for (const e of ruledRequests(events)) {
    const id = e.payload.proxy_rule!.rule_id
    hits.set(id, (hits.get(id) ?? 0) + 1)
  }
  return hits
}
