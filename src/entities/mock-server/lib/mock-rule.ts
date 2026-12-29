import type { MockMethod, MockRuleErrors, MockRuleInput } from '../types'
import { validateConditions } from './mock-conditions'

// Mirrors the server's limits and checks (modules/httpdumps/mock.go), so the
// form can show the error before a round trip; the server's 422 still wins.
export const MOCK_PREFIX = '/mock'
export const MAX_BODY_BYTES = 1024 * 1024
export const MAX_DELAY_MS = 30000

export type PathPart = { text: string; kind: 'text' | 'param' | 'wildcard' }

// A path segment with a parameter in it: `{id}`, or `{Sid}.json` as in Twilio's
// API. null: a plain segment.
export const paramSegment = (seg: string): { prefix: string; name: string; suffix: string } | null => {
  // As the server: from brace to brace is one parameter, `{base}...{head}` too.
  if (/^\{[^/]+\}$/.test(seg)) return { prefix: '', name: seg, suffix: '' }
  const m = /^([^{}]*)\{([^{}]+)\}([^{}]*)$/.exec(seg)
  return m && { prefix: m[1], name: `{${m[2]}}`, suffix: m[3] }
}

// Splits a rule path into plain text, `{param}` and a trailing `*`, for colouring.
export const pathParts = (path: string): PathPart[] => {
  const parts: PathPart[] = []
  const push = (text: string, kind: PathPart['kind']) => {
    const last = parts[parts.length - 1]
    if (kind === 'text' && last?.kind === 'text') {
      last.text += text
    } else if (text) {
      parts.push({ text, kind })
    }
  }

  path.split(/(\/)/).forEach((seg) => {
    const param = paramSegment(seg)
    if (param) {
      push(param.prefix, 'text')
      push(param.name, 'param')
      push(param.suffix, 'text')
    } else if (seg === '*') push(seg, 'wildcard')
    else push(seg, 'text')
  })

  return parts
}

// The request URI as the rule sees it: without the /mock prefix. The HTTP
// dump stores the URI without its leading slash (`mock/users/1`).
export const requestPath = (uri: string): string => {
  const full = uri.startsWith('/') ? uri : `/${uri}`
  const isMock = full === MOCK_PREFIX || /^\/mock[/?]/.test(full)
  const rest = isMock ? full.slice(MOCK_PREFIX.length) : full
  return rest === '' || rest.startsWith('?') ? `/${rest}` : rest
}

// The dump keeps the query apart from the URI; put it back for display.
export const withQuery = (path: string, query: Record<string, unknown> | undefined): string => {
  if (path.includes('?') || !query || !Object.keys(query).length) return path
  const qs = new URLSearchParams()
  Object.entries(query).forEach(([k, v]) => {
    const values = Array.isArray(v) ? v : [v]
    values.forEach((x) => qs.append(k, typeof x === 'string' ? x : JSON.stringify(x)))
  })
  return `${path}?${qs}`
}

const segments = (p: string): string[] => {
  const trimmed = p.replace(/^\/+|\/+$/g, '')
  return trimmed ? trimmed.split('/') : []
}

// Mirrors the server's matchMockPath: exact segments, {param} for one, a
// trailing * for the rest (zero or more); trailing slashes and the query ignored.
export const matchPath = (pattern: string, path: string): boolean => {
  const ps = segments(pattern)
  const xs = segments(path.split('?')[0])
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]
    if (p === '*') return true
    if (i >= xs.length) return false
    const param = paramSegment(p)
    if (!param) {
      if (p !== xs[i]) return false
      continue
    }
    const { prefix, suffix } = param
    if (xs[i].length <= prefix.length + suffix.length) return false
    if (!xs[i].startsWith(prefix) || !xs[i].endsWith(suffix)) return false
  }
  return ps.length === xs.length
}

export const bodyBytes = (body: string): number => new TextEncoder().encode(body).length

const pathError = (path: string): string | undefined => {
  if (!path.startsWith('/')) return 'Path must start with “/”.'
  const segs = path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]
    if (s === '*') {
      if (i !== segs.length - 1) return '“*” is allowed only as the last segment.'
    } else if (s.includes('*')) {
      return '“*” must be a whole segment.'
    } else if (s.startsWith('{') || s.endsWith('}')) {
      if (!paramSegment(s)) return 'Every “{” needs a closing “}”.'
    }
  }
  return undefined
}

export const validateRule = (rule: MockRuleInput): MockRuleErrors => {
  const errors: MockRuleErrors = {}

  const path = pathError(rule.path.trim())
  if (path) errors.path = path

  if (!Number.isInteger(rule.status) || rule.status < 100 || rule.status > 599) {
    errors.status = 'Status must be between 100 and 599.'
  }
  if (!Number.isInteger(rule.delay_ms) || rule.delay_ms < 0 || rule.delay_ms > MAX_DELAY_MS) {
    errors.delay_ms = `From 0 to ${MAX_DELAY_MS} ms.`
  }
  // the seed field shows only with the template on
  if (rule.template && !Number.isInteger(rule.seed)) {
    errors.seed = 'Seed must be a whole number.'
  }
  if (bodyBytes(rule.body) > MAX_BODY_BYTES) {
    errors.body = 'Body must be at most 1 MB.'
  }
  const names = Object.keys(rule.headers)
  const twice = names.find((k, i) => names.findIndex((x) => x.toLowerCase() === k.toLowerCase()) !== i)
  if (names.some((k) => !k.trim() || /[\s:]/.test(k))) {
    errors.headers = 'Header names cannot be empty or contain spaces or “:”.'
  } else if (twice) {
    errors.headers = `Header “${twice}” is set twice.`
  }

  return { ...errors, ...validateConditions(rule.conditions ?? []) }
}

export const emptyDraft = (): MockRuleInput => ({
  project: '',
  name: '',
  method: 'GET',
  path: '',
  status: 200,
  headers: { 'Content-Type': 'application/json' },
  body: '',
  delay_ms: 0,
  enabled: true,
  template: false,
  seed: 0,
  conditions: [],
})

const ID_SEGMENT = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

// A new rule prefilled from a captured request: numeric and UUID segments
// become `{id}`, the query string is dropped (the matcher ignores it).
export const draftFromRequest = (method: string, uri: string, project: string): MockRuleInput => {
  const path = requestPath(uri).split('?')[0]
  const generic = path
    .split('/')
    .map((seg) => (ID_SEGMENT.test(seg) ? '{id}' : seg))
    .join('/')

  return {
    ...emptyDraft(),
    method: method.toUpperCase() as MockMethod,
    path: generic || '/',
    project,
  }
}
