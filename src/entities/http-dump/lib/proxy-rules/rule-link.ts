import type { LocationQuery } from 'vue-router'
import type { HttpDump, ProxyRuleInput, ProxyRuleMethod } from '../../types'
import { PROXY_RULES_PATH } from './use-proxy-rules'

// «Make a rule»: the rules page opens a new rule for the host, the method and
// the path of a captured request, and offers the fields of its form. They
// travel in the address (the form as the request's id), so a reload keeps the draft.
const METHODS: string[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

const methodOf = (method: string) =>
  (METHODS.includes(method.toUpperCase()) ? method.toUpperCase() : 'ANY') as ProxyRuleMethod

export const ruleFromDump = (payload: HttpDump, id: string) => ({
  path: PROXY_RULES_PATH,
  query: {
    host: payload.host.replace(/:\d+$/, ''),
    method: methodOf(payload.request.method),
    path: payload.request.uri || '/',
    dump: id
  }
})

export const ruleSeed = (
  query: LocationQuery
): Pick<ProxyRuleInput, 'host' | 'method' | 'path'> | null => {
  const { host, method, path } = query
  if (typeof host !== 'string' || !host) return null
  return {
    host,
    method: methodOf(String(method ?? '')),
    path: typeof path === 'string' && path ? path : '/*'
  }
}
