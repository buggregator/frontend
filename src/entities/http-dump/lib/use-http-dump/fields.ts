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

export const isForm = (type: string | null) => !!type?.includes('x-www-form-urlencoded')

// Takes a lone «%» and a body cut inside a %-code as they are.
export const formFields = (body: string) => Object.fromEntries(new URLSearchParams(body))

const parse = (body: string, type: string | null): unknown => {
  if (isForm(type)) return formFields(body)
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

export const sameFields = (post: Record<string, unknown>, body: string, type: string | null) => {
  const read = parse(body, type)
  if (!read || typeof read !== 'object') return false
  const fields = read as Record<string, unknown>
  const names = Object.keys(post)
  return (
    names.length === Object.keys(fields).length &&
    names.every((name) => JSON.stringify(post[name]) === JSON.stringify(fields[name]))
  )
}
