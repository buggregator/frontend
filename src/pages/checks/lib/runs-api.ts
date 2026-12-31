import { ApiError, useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io/constants'
import type { Check, CheckKey, Run } from '../types'

const BASE = `${REST_API_URL}/api/plugin-series`
const query = (params: Record<string, string>) => new URLSearchParams(params).toString()
const keyOf = ({ project, plugin, series }: CheckKey) => ({ project, plugin, series })

// All that the server keeps of one check.
export const MOST_RUNS = 500

export const useRunsApi = () => {
  const request = useApiRequest()

  return {
    // An older server answers an unknown /api route with the page's HTML and 200.
    checks: async (project = ''): Promise<Check[]> => {
      const body = await request<{ series?: Check[] } | null>(project ? `${BASE}?${query({ project })}` : BASE)
      if (!Array.isArray(body?.series)) throw new ApiError('This server keeps no runs', 200, {}, true)
      return body.series
    },
    // Newest first.
    runs: async (check: CheckKey, limit: number): Promise<Run[]> => {
      const body = await request<{ runs?: Run[] } | null>(`${BASE}/runs?${query({ ...keyOf(check), limit: String(limit) })}`)
      return body?.runs ?? []
    },
    remove: (check: CheckKey) => request<null>(`${BASE}?${query(keyOf(check))}`, 'DELETE')
  }
}
