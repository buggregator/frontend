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
