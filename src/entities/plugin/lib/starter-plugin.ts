import { luaKey, luaString } from './lua-text'

// A small working plugin for one caught request: what a person starts from
// when they write it by hand. Everything in it can be missing in the next
// request, so it reads through `or {}` and never fails on that.

type Json = Record<string, unknown>
type Input = { method: string; path: string; body: unknown }

const MAX_FIELDS = 8
const MAX_COLUMNS = 5
const TITLES = ['title', 'subject', 'event', 'type', 'action', 'name', 'status']
// A card takes 300 characters; the next request may bring a longer one.
const MAX_TITLE = 120

const isObject = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isPlain = (value: unknown) => ['string', 'number', 'boolean'].includes(typeof value)
const plainKeys = (value: Json) => Object.keys(value).filter((key) => isPlain(value[key]))
const isRows = (value: unknown): value is Json[] =>
  Array.isArray(value) && isObject(value[0]) && plainKeys(value[0]).length > 0

// «order_total» → «Order total»
const words = (key: string) => {
  const text = key.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1) || key
}

type Part = { name: string; from: string; value: Json }

const keyValueBlock = ({ name, from, value }: Part) => {
  const items = plainKeys(value).slice(0, MAX_FIELDS)
  return [
    `        { type = "keyvalue", title = ${luaString(name)}, items = {`,
    ...items.map((key) => `          { ${luaString(words(key))}, ${from}${luaKey(key)} },`),
    '        } },'
  ]
}

const findRows = (body: unknown, nested: [string, Json][]) => {
  if (isRows(body)) return { title: 'Rows', from: 'body', first: body[0] }
  if (!isObject(body)) return null
  const places: [string, Json][] = [['body', body], ...nested.map(([, v], i): [string, Json] => [`part${i + 1}`, v])]
  for (const [from, value] of places) {
    const key = Object.keys(value).find((k) => isRows(value[k]))
    if (key) return { title: words(key), from: `${from}${luaKey(key)}`, first: (value[key] as Json[])[0] }
  }
  return null
}

const takesOf = ({ method, path, body }: Input) => {
  const parts = [`method = ${luaString(method.toUpperCase())}`, `path = ${luaString(path)}`]
  // Many services post to «/»: by the path alone it would take them all.
  const keys = path === '/' && isObject(body) ? Object.keys(body).filter((key) => key && body[key] != null && !key.includes('.')) : []
  if (keys.length) parts.push(`body = { ${keys.slice(0, 2).map((key) => `[${luaString(key)}] = true`).join(', ')} }`)
  return parts.join(', ')
}

export const starterPlugin = (input: Input): string => {
  const { method, path, body } = input
  const root = isObject(body) ? body : {}
  const nested = Object.entries(root)
    .filter((entry): entry is [string, Json] => isObject(entry[1]) && (plainKeys(entry[1]).length > 0 || Object.values(entry[1]).some(isRows)))
    .slice(0, 3)
  const rows = findRows(body, nested)
  const columns = rows ? plainKeys(rows.first).slice(0, MAX_COLUMNS) : []
  const title = TITLES.find((key) => typeof root[key] === 'string' && root[key] && String(root[key]).length <= MAX_TITLE)

  const parts: Part[] = [
    { name: 'Main', from: 'body', value: root },
    ...nested.map(([key, value], i) => ({ name: words(key), from: `part${i + 1}`, value }))
  ].filter(({ value }) => plainKeys(value).length > 0)

  return [
    `-- Makes a card of ${method.toUpperCase()} ${path.replace(/\s+/g, ' ')}`,
    'return {',
    '  api = 1,',
    `  takes = { ${takesOf(input)} },`,
    '  parse = function(req)',
    '    local body = req.body',
    ...nested.map(([key], i) => `    local part${i + 1} = body${luaKey(key)} or {}`),
    ...(rows
      ? [
          '    local rows = {}',
          `    for i, row in ipairs(${rows.from} or {}) do`,
          // The cap of a card, and a list that mixes rows with something else.
          '      if i <= 500 and type(row) == "table" then',
          `        rows[#rows + 1] = { ${columns.map((key) => `row${luaKey(key)}`).join(', ')} }`,
          '      end',
          '    end'
        ]
      : []),
    '    return {',
    `      title = ${title ? `body${luaKey(title)}` : luaString(`${method.toUpperCase()} ${path}`)},`,
    '      labels = {},',
    '      blocks = {',
    ...parts.flatMap(keyValueBlock),
    ...(rows
      ? [
          `        { type = "table", title = ${luaString(rows.title)}, columns = { ${columns.map((key) => luaString(words(key))).join(', ')} }, rows = rows },`
        ]
      : []),
    ...(parts.length || rows ? [] : ['        { type = "code", title = "JSON", language = "json", code = json.encode(body) },']),
    '      },',
    '    }',
    '  end,',
    '}',
    ''
  ].join('\n')
}

/** «/webhooks/orders» → «orders»; one that is taken gets a number. */
export const suggestName = (path: string, taken: string[] = []): string => {
  const last = path.split('/').filter((part) => /[a-z]/i.test(part)).pop() ?? ''
  const base = last.toLowerCase().replace(/[^a-z\d_-]+/g, '-').replace(/^[-_]+|[-_]+$/g, '').slice(0, 60) || 'my-plugin'
  // The server keeps this one for itself.
  const name = base === 'try' ? 'try-plugin' : base
  if (!taken.includes(name)) return name
  let n = 2
  while (taken.includes(`${name}-${n}`)) n++
  return `${name}-${n}`
}

export const NAME_RULE = 'Small letters, digits, «-» and «_», at most 64, beginning with a letter or a digit.'
export const isPluginName = (name: string) => /^[a-z\d][a-z\d_-]{0,63}$/.test(name) && name !== 'try'
