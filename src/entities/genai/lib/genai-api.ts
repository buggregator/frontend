import { storeToRefs } from 'pinia'
import { REST_API_URL } from '@/shared/lib/io'
import { useProfileStore } from '@/shared/stores'
import type {
  GenAICall,
  GenAICallDetail,
  GenAIChat,
  GenAIChatDetail,
  GenAIStats,
  GenAITurnMessages
} from '../types'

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

export type GenAIPage<T> = { rows: T[]; total: number }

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

  const pageOf = async <T>(
    path: string,
    query: GenAIQuery,
    { page = 1, limit = 50 }: { page?: number; limit?: number }
  ): Promise<GenAIPage<T>> => {
    const params = genaiParams(query)
    params.set('limit', String(limit))
    if (page > 1) params.set('page', String(page))
    const body = await request<{ data: T[] | null; meta?: { total?: number } }>(`${path}?${params}`)
    const rows = body.data ?? []
    return { rows, total: body.meta?.total ?? rows.length }
  }

  // Newest first.
  const list = (query: GenAIQuery, options = {}) => pageOf<GenAICall>('calls', query, options)

  const detail = (id: string) => request<GenAICallDetail>(`calls/${encodeURIComponent(id)}`)

  // The chats with a call that fits, the last active first.
  const chats = (query: GenAIQuery, options = {}) => pageOf<GenAIChat>('chats', query, options)

  // By its id, or the id of any of its calls.
  const chat = (id: string) => request<GenAIChatDetail>(`chats/${encodeURIComponent(id)}`)

  // The conversation from call number `offset` on, one entry per call.
  const chatMessages = async (id: string, offset: number, limit: number) => {
    const params = new URLSearchParams({ offset: String(offset), limit: String(limit) })
    const path = `chats/${encodeURIComponent(id)}/messages?${params}`
    return (await request<{ data: GenAITurnMessages[] | null }>(path)).data ?? []
  }

  // Of all calls of the chats that fit, as the list of chats counts them.
  const stats = (query: GenAIQuery) =>
    request<GenAIStats>(`stats?${new URLSearchParams([...genaiParams(query), ['by', 'chat']])}`)

  // No project: the calls of every project.
  const clear = (project?: string) =>
    request<unknown>(`calls${project ? `?${new URLSearchParams({ project })}` : ''}`, { method: 'DELETE' })

  return { list, detail, chats, chat, chatMessages, stats, clear }
}
