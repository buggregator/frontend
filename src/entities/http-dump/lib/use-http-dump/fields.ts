import { formFields, isForm } from '@/shared/lib/form-body'

type Headers = Record<string, string[] | string>

const first = (value?: string[] | string) => (Array.isArray(value) ? value[0] : value)

// A header by its name, in any case, without its parameters («; charset=…»).
export const headerOf = (headers: Headers | null | undefined, name: string): string | null => {
  const key = Object.keys(headers ?? {}).find((k) => k.toLowerCase() === name)
  return (key && first(headers![key])?.split(';')[0]?.trim()) || null
}

// One row for each value: Set-Cookie comes several times. A header sent empty
// keeps its row.
export const fieldRows = (fields: Record<string, unknown> | null | undefined) =>
  Object.entries(fields ?? {}).flatMap(([label, value]) =>
    (Array.isArray(value) && value.every((v) => typeof v === 'string') && value.length
      ? value
      : [value]
    ).map((v) => ({ label, value: v === '' || v == null ? '(empty)' : v }))
  )

const parse = (body: string, type: string | null): unknown => {
  if (isForm(type)) return formFields(body)
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

// The server sorts the names, the body has its own order.
const inOrder = (value: unknown): string =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v
  )

export const sameFields = (post: Record<string, unknown>, body: string, type: string | null) => {
  const read = parse(body, type)
  if (!read || typeof read !== 'object') return false
  return inOrder(post) === inOrder(read)
}
