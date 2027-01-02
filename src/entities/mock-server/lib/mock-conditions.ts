import { formFields, isForm } from '@/shared/lib/form-body'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import type { MockCondition, MockConditionIn, MockConditionOp, MockHttpDump, MockRuleErrors } from '../types'

// Mirrors the server's checks (modules/httpdumps/mock_conditions.go), so the
// form can show the error before a round trip; the server's 422 still wins.
export const MAX_CONDITIONS = 20
export const MAX_CONDITION_VALUE_BYTES = 4096
const MAX_CONDITION_NAME_BYTES = 512

export const CONDITION_PLACES: {
  value: MockConditionIn
  label: string
  // The name field: what it asks for, and an example.
  nameLabel: string
  example: string
}[] = [
  { value: 'header', label: 'Header', nameLabel: 'header name', example: 'Authorization' },
  { value: 'body', label: 'Body field', nameLabel: 'body field path', example: 'card.token' },
  { value: 'form', label: 'Form field', nameLabel: 'form field name', example: 'metadata[order_id]' },
]

export const CONDITION_OPS: { value: MockConditionOp; label: string; sign: string }[] = [
  { value: 'equals', label: 'equals', sign: '=' },
  { value: 'not_equals', label: 'does not equal', sign: '≠' },
  { value: 'exists', label: 'is present', sign: 'is present' },
  { value: 'not_exists', label: 'is missing', sign: 'is missing' },
]

export const needsValue = (op: MockConditionOp): boolean => op === 'equals' || op === 'not_equals'

export const emptyCondition = (): MockCondition => ({ in: 'header', name: '', op: 'equals', value: '' })

const bytes = (s: string) => new TextEncoder().encode(s).length

// "$.items[0].id", "items[0].id" and "items.0.id" are the same path; every
// key must be non-empty.
const isBodyPath = (name: string): boolean => {
  const s = name.replace(/^\$/, '').replace(/^\./, '').replace(/\[/g, '.').replace(/\]/g, '')
  return s !== '' && s.split('.').every((k) => k !== '')
}

const conditionError = (c: MockCondition): string | undefined => {
  const name = c.name.trim()
  if (!name) return 'Name is required.'
  if (bytes(name) > MAX_CONDITION_NAME_BYTES) return 'Name must be at most 512 bytes.'
  if (c.in === 'header' && /[\s:]/.test(name)) return 'Header names cannot contain spaces or “:”.'
  if (c.in === 'body' && !isBodyPath(name)) return 'Use a field path like card.token, items.0.id or items.*.id.'
  if (needsValue(c.op) && bytes(c.value ?? '') > MAX_CONDITION_VALUE_BYTES) return 'Value must be at most 4 KB.'
  return undefined
}

export const sameCondition = (a: MockCondition, b: MockCondition): boolean =>
  a.in === b.in && a.name === b.name && a.op === b.op && (!needsValue(a.op) || a.value === b.value)

const contentType = (headers: MockHttpDump['request']['headers']): string | null =>
  Object.entries(headers || {}).find(([name]) => name.toLowerCase() === 'content-type')?.[1]?.[0]?.toLowerCase() ?? null

// As the server reads it: a request without a Content-Type may be a form too.
const hasForm = ({ headers, body }: MockHttpDump['request']): boolean => {
  const type = contentType(headers)
  return type ? isForm(type) : /^[^\s{["<=&][^\s{"<=&]*=/.test(body)
}

// Go's url.ParseQuery drops a pair with a raw «;» or a broken %-code, where
// URLSearchParams takes it. The «&» in front keeps a leading «?» in the name.
const pairsServerReads = (body: string): string =>
  `&${body
    .split('&')
    .filter((pair) => !pair.includes(';') && !/%(?![0-9a-f]{2})/i.test(pair))
    .join('&')}`

// The proxy marks a body it cut in the text itself, not with `body_truncated`.
const PROXY_CUT = '\n[truncated]'

// Each field of a captured form as a condition a rule can take, only those the
// server reads the same. A value too long to compare becomes «is present»; a
// body cut on the way in loses its last field, which may be cut too.
export const formConditions = (req: MockHttpDump['request']): MockCondition[] => {
  if (!req.body || !hasForm(req)) return []
  const isCut = req.body_truncated || req.body.endsWith(PROXY_CUT)
  const body = isCut ? req.body.slice(0, Math.max(0, req.body.lastIndexOf('&'))) : req.body
  return Object.entries(formFields(pairsServerReads(body)))
    .flatMap(([name, value]) => [...new Set([value].flat())].map((v): MockCondition => ({ in: 'form', name, op: 'equals', value: v })))
    .map((c): MockCondition =>
      bytes(c.value ?? '') > MAX_CONDITION_VALUE_BYTES ? { in: 'form', name: c.name, op: 'exists' } : c
    )
    // U+FFFD: bytes that are no UTF-8, the server compares them as they came
    .filter((c) => c.name === c.name.trim() && !`${c.name}${c.value ?? ''}`.includes('\uFFFD') && !conditionError(c))
    .filter((c, i, all) => all.findIndex((x) => sameCondition(x, c)) === i)
}

export const validateConditions = (list: MockCondition[]): MockRuleErrors => {
  if (list.length > MAX_CONDITIONS) return { conditions: `A rule can have at most ${MAX_CONDITIONS} conditions.` }

  const errors: MockRuleErrors = {}
  list.forEach((c, i) => {
    const error = conditionError(c)
    if (error) errors[`conditions.${i}`] = error
  })
  return errors
}

// What the server stores: no value for exists / not_exists, names trimmed.
export const cleanConditions = (list: MockCondition[]): MockCondition[] =>
  list.map((c) => {
    const clean: MockCondition = { in: c.in, name: c.name.trim(), op: c.op }
    if (needsValue(c.op)) clean.value = c.value ?? ''
    return clean
  })

// "header Authorization = Bearer good", for tooltips and lists.
export const conditionText = (c: MockCondition): string => {
  const op = CONDITION_OPS.find((o) => o.value === c.op)
  const sign = op?.sign ?? c.op
  return needsValue(c.op) ? `${c.in} ${c.name} ${sign} ${c.value ?? ''}` : `${c.in} ${c.name} ${sign}`
}

export const conditionsCountText = (n: number): string =>
  n ? `+${plainCountOf(n, 'condition')}` : ''
