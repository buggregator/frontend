import { ApiError, useApiRequest } from '../api-request'

// The rule routes of the server share one shape (/api/smtp/rules,
// /api/proxy/rules): list, create, update, delete and POST …/order.

export const useRuleApi = <Rule, Input>(base: string) => {
  const request = useApiRequest()
  const one = (id: string) => `${base}/${encodeURIComponent(id)}`

  // An older server answers an unknown /api route with the page's HTML and 200.
  const rulesOf = (body: { data?: Rule[] | null } | null): Rule[] => {
    if (!body || !('data' in body)) throw new ApiError('This server has no such rules', 200, {}, true)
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
