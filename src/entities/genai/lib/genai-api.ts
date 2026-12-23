import { storeToRefs } from 'pinia'
import { REST_API_URL } from '@/shared/lib/io'
import { useProfileStore } from '@/shared/stores'
import type { GenAICall, GenAICallDetail, GenAIStats } from '../types'

// The filters GET /api/genai/calls and /api/genai/stats share.
export type GenAIQuery = {
  // 15m, 24h, 7d…; «all»: no bound.
  window: string
  project?: string
  provider?: string
  model?: string
  source?: string
  service?: string
  trace_id?: string
  conversation_id?: string
  has_error?: '' | 'true' | 'false'
  has_tool_calls?: '' | 'true' | 'false'
  q?: string
}

export type GenAICallsPage = { rows: GenAICall[]; total: number }

export class GenAILoadError extends Error {
  constructor(
    readonly status: number,
    detail = '',
    message = ''
  ) {
    super(
      message ||
        (status
          ? `The server answered ${status}${detail ? `: ${detail}` : ''}`
          : 'The server could not be reached')
    )
    this.name = 'GenAILoadError'
  }
}

export const genaiParams = (query: GenAIQuery) =>
  new URLSearchParams(Object.entries(query).filter(([, v]) => !!v) as [string, string][])

const reasonOf = async (res: Response) => {
  try {
    const body = await res.json()
    return String(body?.message ?? body?.error ?? '')
  } catch {
    return ''
  }
}

export const useGenAIApi = () => {
  const { token } = storeToRefs(useProfileStore())

  const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    let res: Response
    try {
      res = await fetch(`${REST_API_URL}/api/genai/${path}`, {
        ...init,
        headers: { 'X-Auth-Token': token.value }
      })
    } catch {
      throw new GenAILoadError(0)
    }
    if (!res.ok) throw new GenAILoadError(res.status, await reasonOf(res))
    // A server without the module answers any path with its web page.
    if (!(res.headers.get('Content-Type') ?? '').includes('json')) {
      throw new GenAILoadError(res.status, '', 'This server does not collect LLM calls')
    }
    return (await res.json()) as T
  }

  // Newest first.
  const list = async (query: GenAIQuery, { page = 1, limit = 50 } = {}): Promise<GenAICallsPage> => {
    const params = genaiParams(query)
    params.set('limit', String(limit))
    if (page > 1) params.set('page', String(page))
    const body = await request<{ data: GenAICall[] | null; meta?: { total?: number } }>(`calls?${params}`)
    const rows = body.data ?? []
    return { rows, total: body.meta?.total ?? rows.length }
  }

  const detail = (id: string) => request<GenAICallDetail>(`calls/${encodeURIComponent(id)}`)

  const stats = (query: GenAIQuery) => request<GenAIStats>(`stats?${genaiParams(query)}`)

  // No project: the calls of every project.
  const clear = (project?: string) =>
    request<unknown>(`calls${project ? `?${new URLSearchParams({ project })}` : ''}`, { method: 'DELETE' })

  return { list, detail, stats, clear }
}
