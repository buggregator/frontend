import type { MockOpenAPIOperation, MockRule } from '../types'
import { paramSegment } from './mock-rule'

// The server's MaxMockRulesPerProject: stored rules of one project; the rules
// for every project count as one of their own.
export const MAX_PROJECT_RULES = 500

// Names an operation whatever its path parameters are called, as the server's
// operationKey does.
export const operationKey = (method: string, path: string): string => {
  const segs = path.split('/').filter(Boolean).map((seg) => {
    const param = paramSegment(seg)
    return param ? `${param.prefix}{}${param.suffix}` : seg
  })
  return `${method.toUpperCase()} /${segs.join('/')}`
}

const VERSION = /^(v\d+(\.\d+)*|\d{4}-\d{2}-\d{2})$/i

// An operation without tags goes by the first word of its path after the version.
const groupName = (op: MockOpenAPIOperation): string => {
  if (op.tags[0]) return op.tags[0]
  const path = op.operation.slice(op.operation.indexOf(' ') + 1)
  const word = path.split('/').find((s) => s && !VERSION.test(s) && !s.includes('{'))
  if (!word) return 'Other'
  const name = word.replace(/[_-]+/g, ' ')
  return name[0].toUpperCase() + name.slice(1)
}

export interface OperationGroup {
  name: string
  operations: MockOpenAPIOperation[]
}

// Groups with chosen operations first, the most chosen on top.
export const groupOperations = (list: MockOpenAPIOperation[], chosen: Set<string>): OperationGroup[] => {
  const groups = new Map<string, MockOpenAPIOperation[]>()
  list.forEach((op) => {
    const name = groupName(op)
    groups.set(name, [...(groups.get(name) ?? []), op])
  })
  const count = (g: OperationGroup) => g.operations.filter((op) => chosen.has(op.operation)).length
  return [...groups]
    .map(([name, operations]) => ({ name, operations }))
    .map((g) => ({ g, n: count(g) }))
    .sort((a, b) => b.n - a.n || a.g.name.localeCompare(b.g.name))
    .map(({ g }) => g)
}

export const matchesOperation = (op: MockOpenAPIOperation, query: string): boolean =>
  `${op.method} ${op.path} ${op.summary || op.name}`.toLowerCase().includes(query.trim().toLowerCase())

// The rules of a group by the operation they answer. A rule whose method or
// path was edited answers no operation of the spec: it is left alone.
export const rulesByOperation = (
  rules: MockRule[],
  group: string,
  project: string,
  list: MockOpenAPIOperation[]
): Map<string, MockRule[]> => {
  const byKey = new Map<string, MockRule[]>()
  rules.forEach((r) => {
    if (r.read_only || r.group !== group || r.project !== project) return
    const key = operationKey(r.method, r.path)
    byKey.set(key, [...(byKey.get(key) ?? []), r])
  })
  const out = new Map<string, MockRule[]>()
  list.forEach((op) => {
    const own = byKey.get(operationKey(op.method, op.path))
    if (own) out.set(op.operation, own)
  })
  return out
}

export const plural = (n: number, one: string): string => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`
