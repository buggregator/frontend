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
  // The JSON as sent; of a message on a port its text, or a hex dump.
  body: string
  // Of a message on a port (method TCP): its exact bytes in base64. Left out when empty.
  bytes?: string
}

export type PluginPayload = {
  plugin: string
  title: string
  labels: PluginLabel[]
  blocks: (PluginBlock | UnknownBlock)[]
  // Why the plugin could not read this message of its port.
  error?: string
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

export type PluginError = {
  message: string
  at: string
  // An HTTP dump, or a message of the port: `via` tells which.
  event: string
  via?: 'http' | 'port'
}

// The TCP port of a plugin.
export type PluginListen = {
  port: number
  open: boolean
  // Why it is not open. `by`: the plugin or the server's own port that has it.
  reason?: 'plugin' | 'server' | 'taken' | 'denied' | 'other'
  by?: string
  connections: number
  // Turned away since the server started: too many at once.
  refused: number
}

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
  // Only of a plugin with a port, and only when its file loads.
  listen?: PluginListen
  modified_at: string
  // Both since the server started.
  taken: number
  failed: number
  last_taken_at: string | null
  last_error: PluginError | null
  // The text of a ready plugin as an earlier server had it, not changed by
  // anybody: this server has a newer one.
  newer?: boolean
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
  // A port must be published too. Left out by a server without plugin ports.
  container?: boolean
  plugins: PluginFile[]
}

// One message a try-out cut out of the bytes. `bytes` and `reply` are base64.
export type PluginTryMessage = {
  bytes?: string
  card: Pick<PluginPayload, 'title' | 'labels' | 'blocks'> | null
  reply?: string
  error: string
  warnings: string[]
  close: boolean
}

export type PluginTry = {
  taken: boolean
  // What did not hold: «method», «headers.stripe-signature», «match».
  why: string
  card: Pick<PluginPayload, 'title' | 'labels' | 'blocks'> | null
  error: string
  warnings: string[]
  duration_ms: number
  // What the sender of the HTTP request would get.
  reply?: { status: number; headers: Record<string, string>; body: string }
  // Of a plugin with a port: its messages, and the bytes left after them (base64).
  messages?: PluginTryMessage[]
  rest?: string
}

// What a text is tried on: a stored event, or bytes as a client would send them.
export type PluginTryInput = { event: string } | { text: string } | { hex: string }

// `input` left out: the stored event of this id.
export type PluginSample = { id: string; label: string; input?: PluginTryInput }
