// A form out of the JSON Schema of a tool, or of a question of a server. What
// a field cannot hold is written as JSON; a schema that is no list of fields
// is not drawn at all, and says why.

type Schema = Record<string, unknown>
export type ArgKind = 'text' | 'number' | 'integer' | 'choice' | 'json'
export type ArgField = {
  name: string
  kind: ArgKind
  isRequired: boolean
  hint: string
  // choice: the JSON of each value.
  options: { value: string; label: string }[]
}
export type DrawnSchema = { fields: ArgField[]; why: '' } | { fields: null; why: string }

const isObject = (v: unknown): v is Schema => !!v && typeof v === 'object' && !Array.isArray(v)
export const isArgs = isObject

/** «#/$defs/Status» of the same schema; what leads nowhere is left as it is. */
const resolve = (schema: unknown, root: Schema, depth = 0): Schema => {
  if (!isObject(schema)) return {}
  const { $ref: ref, ...own } = schema
  if (typeof ref !== 'string' || !ref.startsWith('#/') || depth > 10) return schema
  const found = ref.slice(2).split('/').reduce<unknown>(
    (at, key) => (isObject(at) ? at[key.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined), root
  )
  return isObject(found) ? { ...resolve(found, root, depth + 1), ...own } : schema
}

const isNull = (schema: Schema) => schema.type === 'null' || schema.const === null
/** «string or null» is a string that may be null. */
const withoutNull = (schema: Schema, root: Schema): { schema: Schema; isNullable: boolean } => {
  if (Array.isArray(schema.type) && schema.type.includes('null')) {
    const types = schema.type.filter((t) => t !== 'null')
    return { schema: { ...schema, type: types.length === 1 ? types[0] : types }, isNullable: true }
  }
  for (const key of ['anyOf', 'oneOf']) {
    const all = schema[key]
    if (!Array.isArray(all)) continue
    const parts = all.map((part) => resolve(part, root))
    const rest = parts.filter((part) => !isNull(part))
    if (rest.length === 1 && rest.length < parts.length) {
      const { [key]: _, ...own } = schema
      return { schema: { ...rest[0], ...own }, isNullable: true }
    }
  }
  return { schema, isNullable: false }
}

const option = (value: unknown, label?: unknown) => ({
  value: JSON.stringify(value),
  label: typeof label === 'string' ? label : typeof value === 'string' ? value : JSON.stringify(value)
})
const choices = (schema: Schema): ArgField['options'] | null => {
  const { enum: values, enumNames: names, oneOf } = schema
  if ('const' in schema) return [option(schema.const)]
  if (Array.isArray(values)) return values.map((v, i) => option(v, Array.isArray(names) ? names[i] : undefined))
  if (Array.isArray(oneOf) && oneOf.length && oneOf.every((o) => isObject(o) && 'const' in o)) {
    return oneOf.map((o) => option(o.const, o.title))
  }
  return schema.type === 'boolean' ? [option(true), option(false)] : null
}

const KINDS: Record<string, ArgKind> = { string: 'text', number: 'number', integer: 'integer' }
const COMBINED = ['anyOf', 'oneOf', 'allOf', '$ref', 'not', 'if']
const kindOf = (schema: Schema): ArgKind =>
  COMBINED.some((key) => key in schema) ? 'json' : (KINDS[String(schema.type)] ?? 'json')

const range = (min: unknown, max: unknown, what: string) => {
  if (min == null && max == null) return ''
  if (max == null) return `${min} or more${what}`
  return min == null ? `up to ${max}${what}` : `${min} to ${max}${what}`
}
const TYPE_WORDS: Record<string, string> = { array: 'a list, as JSON', object: 'an object, as JSON' }
const hintOf = (schema: Schema, kind: ArgKind, isNullable: boolean) => {
  const limits = [
    kind === 'json' && (TYPE_WORDS[String(schema.type)] ?? 'as JSON'),
    kind === 'integer' && 'a whole number',
    range(schema.minimum, schema.maximum, ''),
    range(schema.minLength, schema.maxLength, ' characters'),
    schema.format,
    schema.pattern && `must match ${schema.pattern}`,
    isNullable && 'may be null',
    'default' in schema && `without it: ${JSON.stringify(schema.default)}`
  ].filter(Boolean).join(', ')
  const text = typeof schema.description === 'string' ? schema.description.trim() : ''
  return [text, limits && limits[0].toUpperCase() + limits.slice(1)].filter(Boolean).join(text && !/[.!?]$/.test(text) ? '. ' : ' ')
}

const fieldOf = (name: string, given: unknown, root: Schema, isRequired: boolean): ArgField => {
  const { schema, isNullable } = withoutNull(resolve(given, root), root)
  const options = choices(schema)
  const kind = options ? 'choice' : kindOf(schema)
  const withNull = options && isNullable && !options.some(({ value }) => value === 'null')
  return {
    name, kind, isRequired,
    hint: hintOf(schema, kind, isNullable),
    options: withNull ? [...options, option(null)] : (options ?? [])
  }
}

/** The fields of a schema, those that must be there first. */
export const drawSchema = (given: unknown): DrawnSchema => {
  if (!isObject(given)) return { fields: null, why: 'There is no schema of the arguments here.' }
  const schema = resolve(given, given)
  const properties = isObject(schema.properties) ? schema.properties : {}
  const names = Object.keys(properties)
  const isOther = schema.type !== undefined && schema.type !== 'object'
  const isOpen = !names.length && !!(schema.additionalProperties || schema.patternProperties)
  if (isOther || isOpen || COMBINED.some((key) => key in schema)) {
    return { fields: null, why: 'The schema of this one is more than a list of fields.' }
  }
  const required = Array.isArray(schema.required) ? schema.required : []
  const fields = names.map((name) => fieldOf(name, properties[name], given, required.includes(name)))
  return { fields: [...fields.filter((f) => f.isRequired), ...fields.filter((f) => !f.isRequired)], why: '' }
}

/** «1.50», «15e-1» and «1.5» are one number: its digits and where the point stands. */
const digitsOf = (number: string) => {
  const [, sign, whole, fraction = '', power = '0'] = /^([-+]?)(\d*)\.?(\d*)(?:e([-+]?\d+))?$/i.exec(number.trim()) ?? []
  const all = `${whole}${fraction}`.replace(/^0+/, '')
  const digits = all.replace(/0+$/, '')
  return digits ? `${sign === '-' ? '-' : ''}${digits}e${Number(power) - fraction.length + all.length - digits.length}` : '0'
}
// A number the browser would change on the way: 9007199254740993 becomes …992.
const isLost = (number: string) => digitsOf(number) !== digitsOf(String(Number(number)))
const numbersIn = (json: string) => json.replace(/"[^"\\]*(?:\\.[^"\\]*)*"/g, '""').match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) ?? []
/** Those of a JSON text the browser reads as something else, as it reads them. */
export const lostNumbers = (json: string) => numbersIn(json).filter(isLost).map(Number)
type Parsed = { value?: unknown; error: string }
export const parseJson = (text: string): Parsed => {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (e) {
    return { error: `This is not JSON yet: ${(e instanceof Error ? e.message : String(e)).replace(/^JSON\.parse: /, '')}` }
  }
  return numbersIn(text).some(isLost) ? { error: 'A number in it is too long for the browser, it would be sent changed.' } : { value, error: '' }
}
/** The arguments as a whole. */
export const parseArgs = (text: string): { value: Schema; error: '' } | { value: null; error: string } => {
  const { value, error } = parseJson(text.trim() || '{}')
  if (error) return { value: null, error }
  return isObject(value) ? { value, error: '' } : { value: null, error: 'Arguments are an object: { … }' }
}

/** What was typed into a field, as a value; an empty field is left out. */
export const parseField = (kind: ArgKind, text: string): Parsed => {
  if (!text.trim() && (kind !== 'text' || !text)) return { error: '' }
  if (kind === 'text') return { value: text, error: '' }
  if (kind === 'number' || kind === 'integer') {
    if (!/^\s*-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i.test(text)) return { error: 'This is not a number.' }
    const value = Number(text)
    if (kind === 'integer' && !Number.isInteger(value)) return { error: 'This has to be a whole number.' }
    return isLost(text) ? { error: 'Too long for the browser, it would be sent changed.' } : { value, error: '' }
  }
  return parseJson(text)
}
/** A value as the text of its field. */
export const fieldText = (kind: ArgKind, value: unknown) => {
  if (value === undefined) return ''
  if (kind === 'text') return String(value)
  return kind === 'json' ? JSON.stringify(value, null, 2) : JSON.stringify(value)
}
/** Whether a field can show a value; if not, it is shown as JSON. */
export const fitsField = ({ kind, options }: ArgField, value: unknown) => {
  if (value === undefined || kind === 'json') return true
  if (kind === 'choice') return options.some((o) => o.value === JSON.stringify(value))
  return kind === 'text' ? typeof value === 'string' && value !== '' : typeof value === 'number'
}
