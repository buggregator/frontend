import { storeToRefs } from 'pinia'
import { ApiError, useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import { useProfileStore } from '@/shared/stores'
import type { McpCall, McpCallDetail, McpRun, McpStatus } from '../types'

export type McpQuery = {
  project?: string
  server?: string
  state?: '' | 'failed' | 'slow'
  q?: string
  limit?: number
  // The cursor of the page before.
  before?: string
}
export type McpCallsQuery = McpQuery & { run?: string; service?: 1 }
export type McpPage<T> = { data: T[]; next: string }

type PageBody<T> = { data: T[] | null; meta?: { next?: string | null; has_more?: boolean } }

const search = (query: object) => {
  const params = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))
  ).toString()
  return params && `?${params}`
}

export const useMcpApi = () => {
  const request = useApiRequest()
  const { token } = storeToRefs(useProfileStore())
  const urlOf = (path: string) => `${REST_API_URL}/api/mcp/${path}`

  const get = async <T>(path: string): Promise<T> => {
    const body = await request<T | null>(urlOf(path))
    // A server without the module answers any path with its web page.
    if (body === null) throw new ApiError('This server has no MCP debugger', 404)
    return body
  }
  const page = async <T>(path: string, query: McpQuery): Promise<McpPage<T>> => {
    const { data, meta } = await get<PageBody<T>>(`${path}${search(query)}`)
    return { data: data ?? [], next: (meta?.has_more && meta.next) || '' }
  }
  const callPath = (id: string) => `calls/${encodeURIComponent(id)}`

  return {
    status: () => get<McpStatus>('status'),
    runs: (query: McpQuery) => page<McpRun>('runs', query),
    calls: (query: McpCallsQuery) => page<McpCall>('calls', query),
    call: (id: string) => get<McpCallDetail>(callPath(id)),
    // All of the answer that is stored, as text.
    answer: async (id: string) => {
      const res = await fetch(urlOf(`${callPath(id)}/answer`), { headers: { 'X-Auth-Token': token.value } })
      if (!res.ok) throw new ApiError(`Request failed: ${res.status}`, res.status)
      return res.blob()
    },
    // No project: the calls of every project.
    clear: (project?: string) => request<unknown>(urlOf(`calls${search({ project })}`), 'DELETE')
  }
}
