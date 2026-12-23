import type { HttpDump, HttpReplayInput } from '../../types'
import { encodePath, sentUrl } from '../use-http-dump/build-curl-command'

// The replay form's draft and what of it is sent: only the changes, so the
// server repeats the rest as captured (modules/httpdumps/replay.go).

export type HeaderRow = { name: string; value: string }

export type ReplayDraft = { url: string; method: string; headers: HeaderRow[]; body: string }

// The server leaves these out of every replay: not offered for editing.
const DROPPED = new Set([
  'host', 'content-length', 'content-encoding', 'connection', 'proxy-connection', 'proxy-authenticate',
  'proxy-authorization', 'keep-alive', 'te', 'trailer', 'transfer-encoding', 'upgrade'
])
const isDropped = (name: string) => DROPPED.has(name) || name.startsWith('x-buggregator-')

// «http://mock:shop@…» names Buggregator's project, not a user of the API: the
// server drops it as well.
const isProjectAuth = (name: string, value: string): boolean => {
  const basic = name === 'authorization' && /^basic +(\S+)$/i.exec(value)
  if (!basic) return false
  try {
    return /^(mock|http-dump):/.test(atob(basic[1]))
  } catch {
    return false
  }
}

const TRUNCATED = '\n[truncated]'

const capturedHeaders = (payload: HttpDump): HeaderRow[] =>
  Object.entries(payload.request.headers ?? {})
    .map(([name, value]) => ({ name, value: [value].flat().join(', ') }))
    .filter(({ name, value }) => !isDropped(name.toLowerCase()) && !isProjectAuth(name.toLowerCase(), value))

/** Why the stored body is not the one that was sent; '' = it is. */
export const bodyLost = (payload: HttpDump): string => {
  const { body, body_truncated: cut, headers } = payload.request
  const multipart = Object.entries(headers ?? {}).some(
    ([name, value]) => name.toLowerCase() === 'content-type' && String(value).toLowerCase().includes('multipart/')
  )
  if (!body && multipart) return 'An upload is stored as fields and files, not as the body that was sent.'
  if (cut || body?.endsWith(TRUNCATED)) return 'Only the start of the body was stored.'
  if (body?.includes('\uFFFD')) return 'The body is binary and was not stored byte for byte.'
  return ''
}

/** A request sent to Buggregator itself has no address to repeat it to. */
const targetUrl = (payload: HttpDump): string => {
  const known = sentUrl(payload) ?? payload.mock?.forwarded?.url
  if (known || !payload.proxy) return known ?? ''
  const { uri, query } = payload.request
  const qs = new URLSearchParams()
  Object.entries(query ?? {}).forEach(([k, v]) => [v].flat().forEach((x) => qs.append(k, String(x))))
  const path = `/${encodePath(uri)}`
  return `${payload.scheme === 'https' ? 'https' : 'http'}://${payload.host}${path}${qs.size ? `?${qs}` : ''}`
}

export const replayDraft = (payload: HttpDump): ReplayDraft => {
  const body = payload.request.body ?? ''
  return {
    url: targetUrl(payload),
    method: payload.request.method.toUpperCase(),
    headers: capturedHeaders(payload),
    body: body.includes('\uFFFD') ? '' : body.endsWith(TRUNCATED) ? body.slice(0, -TRUNCATED.length) : body
  }
}

export const validateReplay = (draft: ReplayDraft, payload: HttpDump): Record<string, string> => {
  const errors: Record<string, string> = {}
  if (!/^https?:\/\/[^/\s]+/i.test(draft.url.trim())) {
    errors.url = 'Give a full URL, like https://api.example.com/users?page=2.'
  }
  const names = draft.headers.filter((h) => h.name.trim() || h.value).map((h) => h.name.trim().toLowerCase())
  const twice = names.find((n, i) => names.indexOf(n) !== i)
  if (names.some((n) => !n || /[\s:]/.test(n))) errors.headers = 'Header names cannot be empty or contain spaces or “:”.'
  else if (twice) errors.headers = `Header “${twice}” is set twice.`
  if (bodyLost(payload) && !draft.body) errors.body = 'Give the body to send.'
  return errors
}

const headerChanges = (rows: HeaderRow[], payload: HttpDump): Record<string, string | null> => {
  const before = new Map(capturedHeaders(payload).map((h) => [h.name.toLowerCase(), h]))
  const changes: Record<string, string | null> = {}
  for (const row of rows) {
    const name = row.name.trim()
    if (!name) continue
    if (before.get(name.toLowerCase())?.value !== row.value) changes[name] = row.value
    before.delete(name.toLowerCase())
  }
  before.forEach((h) => (changes[h.name] = null))
  return changes
}

export const replayInput = (draft: ReplayDraft, payload: HttpDump): HttpReplayInput => {
  const start = replayDraft(payload)
  const input: HttpReplayInput = {}
  const url = draft.url.trim()
  // Without a stored URL the server works its own out: say ours.
  if (url !== start.url || !sentUrl(payload)) input.url = url
  if (draft.method !== start.method) input.method = draft.method
  const headers = headerChanges(draft.headers, payload)
  if (Object.keys(headers).length) input.headers = headers
  // A lost body is never sent silently: what the form shows goes out.
  if (draft.body !== start.body || bodyLost(payload)) input.body = draft.body
  return input
}
