// A card a Lua plugin of the server made of an unknown JSON (#14248). Every text
// is plain text, never markup: draw it escaped, make no links of it.
export type PluginColor = 'gray' | 'blue' | 'green' | 'yellow' | 'red'

export type PluginLabel = { text: string; color?: PluginColor | (string & {}) }

export type PluginBlock = { title?: string } & (
  | { type: 'text'; text: string }
  | { type: 'labels'; labels: PluginLabel[] }
  | { type: 'keyvalue'; items: { key: string; value: string }[] }
  | { type: 'table'; columns: string[]; rows: string[][] }
  | { type: 'code'; code: string; language?: string }
)

// A newer server may know more blocks than this UI.
export type UnknownBlock = { type: string; title?: string }

export type PluginRequest = {
  method: string
  uri: string
  host: string
  headers: Record<string, string[]>
  // The JSON as sent.
  body: string
}

export type PluginPayload = {
  plugin: string
  title: string
  labels: PluginLabel[]
  blocks: (PluginBlock | UnknownBlock)[]
  // Only on the event itself, not in the feed.
  request?: PluginRequest
}

// ---- The files behind the cards (/api/plugins) -----------------------------

// `true`: is there; a text, a number or false: is exactly this.
export type PluginCondition = string | number | boolean

export type PluginTakes = {
  // Of the body; left out: JSON.
  format?: 'json' | 'xml' | 'any'
  method?: string
  path?: string
  headers?: Record<string, PluginCondition>
  body?: Record<string, PluginCondition>
}

export type PluginError = { message: string; at: string; event: string }

export type PluginVersion = { id: string; at: string }

export type PluginFile = {
  name: string
  // error: the file cannot be used; stopped: by the server, after failures in a
  // row; off: by a person.
  state: 'ok' | 'error' | 'paused' | 'stopped' | 'off'
  // Why, for error, paused and stopped.
  error: string
  paused_until?: string
  warnings: string[]
  takes: PluginTakes | null
  has_match: boolean
  modified_at: string
  // Both since the server started.
  taken: number
  failed: number
  last_taken_at: string | null
  last_error: PluginError | null
}

// A plugin that comes with the server. Turned on, it is a file like any other.
export type ReadyPlugin = {
  name: string
  // The first line of the comment at the top of `source`.
  title: string
  about: string
  source: string
  added: boolean
}

export type PluginFileText = PluginFile & { source: string; versions: PluginVersion[] }

export type PluginListing = {
  enabled: boolean
  dir: string
  // The folder cannot be read.
  error?: string
  // false: they go away with the container. Left out when not known.
  kept?: boolean
  plugins: PluginFile[]
}

export type PluginTry = {
  taken: boolean
  // What did not hold: «method», «headers.stripe-signature», «match».
  why: string
  card: Pick<PluginPayload, 'title' | 'labels' | 'blocks'> | null
  error: string
  warnings: string[]
  duration_ms: number
}

// A caught request to try a text on.
export type PluginSample = { id: string; label: string }
