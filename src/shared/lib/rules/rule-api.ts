import { storeToRefs } from 'pinia'
import { useProfileStore } from '../../stores'

// The rule routes of the server share one shape (/api/smtp/rules,
// /api/proxy/rules): list, create, update, delete and POST …/order.

export type RuleErrors = Record<string, string>

export class RuleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    // field → message of a 422
    readonly fields: RuleErrors = {},
    // An older server without the route.
    readonly unsupported = status === 404
  ) {
    super(message)
    this.name = 'RuleApiError'
  }
}

/** A JSON request with the user's token; any failure is a RuleApiError. */
export const useApiRequest = () => {
  const { token } = storeToRefs(useProfileStore())

  return async <T>(url: string, method = 'GET', payload?: unknown): Promise<T> => {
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
      throw new RuleApiError('The server cannot be reached', 0)
    }
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      throw new RuleApiError(body?.message || `Request failed: ${res.status}`, res.status, body?.errors || {})
    }
    return body as T
  }
}

export const useRuleApi = <Rule, Input>(base: string) => {
  const request = useApiRequest()
  const one = (id: string) => `${base}/${encodeURIComponent(id)}`

  // An older server answers an unknown /api route with the page's HTML and 200.
  const rulesOf = (body: { data?: Rule[] | null } | null): Rule[] => {
    if (!body || !('data' in body)) throw new RuleApiError('This server has no such rules', 200, {}, true)
    return body.data ?? []
  }

  return {
    list: () => request<{ data: Rule[] }>(base).then(rulesOf),
    create: (rule: Input) => request<Rule>(base, 'POST', rule),
    update: (id: string, rule: Input) => request<Rule>(one(id), 'PUT', rule),
    remove: (id: string) => request<{ status: boolean }>(one(id), 'DELETE'),
    reorder: (ids: string[]) => request<{ data: Rule[] }>(`${base}/order`, 'POST', { ids }).then(rulesOf)
  }
}

export type RuleApi<Rule, Input> = ReturnType<typeof useRuleApi<Rule, Input>>
