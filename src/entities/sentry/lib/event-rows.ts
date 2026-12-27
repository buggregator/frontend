import { useFormats } from '@/shared/lib/formats'
import { formatDate } from '@/shared/lib/formats/date-time'
import { isSet, type KeyValue } from '@/shared/ui/key-values'
import type { Sentry, SentryContextApp, SentryDevice } from '../types'

const rows = (list: [string, unknown][]): KeyValue[] =>
  list.map(([label, value]) => ({ label, value })).filter(isSet)

// Tags and headers: one sent empty is a fact, too.
export const sentRows = (list: [string, unknown][]): KeyValue[] =>
  list.map(([label, value]) => ({ label, value: value === '' || value == null ? '(empty)' : value }))

const named = (ctx?: { name?: unknown; version?: unknown }) =>
  [ctx?.name, ctx?.version].filter(Boolean).join(' ')

export const runtimeText = (payload: Sentry) => named(payload.contexts?.runtime)

export const contextRows = (payload: Sentry) =>
  rows([
    ['Runtime', runtimeText(payload)],
    ['OS', named(payload.contexts?.os)],
    ['Environment', payload.environment],
    ['Server', payload.server_name],
    ['Logger', payload.logger]
  ])

const USER_LABELS: Record<string, string> = {
  id: 'ID',
  username: 'Username',
  name: 'Name',
  email: 'Email',
  ip_address: 'IP address',
  segment: 'Segment',
  geo: 'Location'
}

// PHP sends an empty map as []. `{{auto}}` is a mark of the browser SDK, not an
// address: Sentry's own server puts the address there.
const isSent = (value: unknown) =>
  value !== undefined && value !== null && value !== '' && value !== '{{auto}}' &&
  (typeof value !== 'object' || Object.keys(value).length > 0)

// The known fields first, then whatever else the app put on the user, those
// inside `data` too.
export const userRows = (payload: Sentry) => {
  const { data, ...own } = (payload.user ?? {}) as Record<string, unknown>
  const inner = data && typeof data === 'object' ? Object.entries(data) : [['data', data] as const]
  const all: Record<string, unknown> = Object.fromEntries(
    [...inner, ...Object.entries(own)].filter(([, value]) => isSent(value))
  )
  const keys = new Set([...Object.keys(USER_LABELS), ...Object.keys(all)])
  return rows([...keys].map((key) => [USER_LABELS[key] ?? key, all[key]]))
}

export const tagRows = (payload: Sentry) => sentRows(Object.entries(payload.tags ?? {}))

export const appRows = (app: SentryContextApp) =>
  rows([
    ['Name', app.app_name],
    ['Version', app.app_version],
    ['Build', app.app_build],
    ['Identifier', app.app_identifier],
    ['ID', app.app_id],
    ['Type', app.type],
    ['Started', app.app_start_time],
    ['Permissions', app.permissions]
  ])

const yesNo = (v: unknown) => (typeof v === 'boolean' ? (v ? 'yes' : 'no') : v)

export const deviceRows = (device: SentryDevice) => {
  const { formatFileSize } = useFormats()
  const size = (v: unknown) => (typeof v === 'number' ? formatFileSize(v) : v)
  const px = (v: unknown) => (v ? `${v}px` : '')
  const d = device as Record<string, unknown>
  return rows([
    ['Name', d.name],
    ['Brand', d.brand],
    ['Model', d.model],
    ['Model ID', d.model_id],
    ['Family', d.family],
    ['Architecture', d.arch],
    ['Battery', d.battery_level ? `${parseInt(String(d.battery_level), 10)}%` : ''],
    ['Charging', yesNo(d.charging)],
    ['Memory', size(d.memory_size)],
    ['Free memory', size(d.free_memory)],
    ['Storage', size(d.storage_size)],
    ['Free storage', size(d.free_storage)],
    ['Started', d.boot_time ? formatDate(d.boot_time as string) : ''],
    ['Orientation', d.orientation],
    ['Screen density', d.screen_density],
    ['Screen DPI', d.screen_dpi],
    ['Screen height', px(d.screen_height_pixels)],
    ['Screen width', px(d.screen_width_pixels)],
    ['Simulator', yesNo(d.simulator)],
    ['Timezone', d.timezone],
    ['Language', d.language],
    ['Locale', d.locale],
    ['ID', d.id]
  ])
}
