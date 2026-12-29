import type { ServerEvent } from '@/shared/types'

// The part of a stored request that matters to plugins, of an `http-dump` as of
// a `plugin` event.
type Stored = {
  proxy?: boolean
  mock?: unknown
  plugin_error?: { plugin: string }
  request?: { method?: string; uri?: string; body?: string; body_truncated?: boolean; headers?: Record<string, string[] | string> }
}

export type CaughtRequest = { id: string; method: string; path: string; body: unknown; at: number; isMarked: boolean }

const parse = (text = ''): unknown => {
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

// The sender said itself what it sends: the server asks no plugin about it.
const isMarkedDump = (headers: Record<string, string[] | string> = {}): boolean =>
  Object.entries(headers).some(([name, value]) => {
    const key = name.toLowerCase()
    const text = String([value].flat()[0] ?? '')
    if (key === 'x-buggregator-event') return true
    const basic = key === 'authorization' && /^basic +(\S+)$/i.exec(text)
    if (!basic) return false
    try {
      return atob(basic[1]).startsWith('http-dump:')
    } catch {
      return false
    }
  })

/** A caught request a plugin could make a card of; null: it never could. */
export const caughtRequest = (event: Pick<ServerEvent<unknown>, 'uuid' | 'payload' | 'timestamp'>): CaughtRequest | null => {
  const { request, proxy, mock } = (event.payload ?? {}) as Stored
  // TCP: a message on the port of a plugin.
  if (!request || request.method === 'TCP' || proxy || mock || request.body_truncated) return null
  const body = parse(request.body)
  if (!body) return null
  // Servers before 2.24 stored the path without its leading «/».
  const [path] = (request.uri ?? '').split('?')
  return {
    id: String(event.uuid),
    method: (request.method ?? 'POST').toUpperCase(),
    path: path.startsWith('/') ? path : `/${path}`,
    body,
    at: event.timestamp * 1000,
    isMarked: isMarkedDump(request.headers)
  }
}

export type CaughtGroup = { place: string; count: number; last: CaughtRequest }

/** Caught JSON no plugin took, by method and path, the newest first. */
export const caughtGroups = (events: ServerEvent<unknown>[], limit = 5): CaughtGroup[] => {
  const groups = new Map<string, CaughtGroup>()
  for (const event of events) {
    if (event.type !== 'http-dump' || (event.payload as Stored)?.plugin_error) continue
    const last = caughtRequest(event)
    if (!last) continue
    const place = `${last.method} ${last.path}`
    const group = groups.get(place)
    if (!group) groups.set(place, { place, count: 1, last })
    else {
      group.count++
      if (last.at > group.last.at) group.last = last
    }
  }
  return [...groups.values()].sort((a, b) => b.last.at - a.last.at).slice(0, limit)
}

/** The same method and path: a new plugin is tried on all of them. */
export const requestsLike = (events: ServerEvent<unknown>[], own: CaughtRequest, limit = 5): CaughtRequest[] => {
  const others = events
    .filter((e) => (e.type === 'http-dump' || e.type === 'plugin') && String(e.uuid) !== own.id)
    .map(caughtRequest)
    .filter((r): r is CaughtRequest => !!r && r.method === own.method && r.path === own.path)
    .sort((a, b) => b.at - a.at)
  return [own, ...others].slice(0, limit)
}
