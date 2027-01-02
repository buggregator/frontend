import type { RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'
import { MENU_ENTRIES } from '../menu'

// The «Observe» menu group (#9245, design #9236 A): the data kinds, whatever
// sent them. Variant B has its own model by data kind (kind-nav.ts).
export type ObserveItem = {
  id: 'errors' | 'traces' | 'logs' | 'llm-calls' | 'mcp' | 'mqtt' | 'checks'
  label: string
  icon: string
  to: RouteLocationRaw
  // null: no number (not loaded yet, or nothing arrived)
  count: string | null
}

type Counts = { errors: number; traces: number; logs: number }

const shown = (n: number | undefined) => (!n ? null : n > 999 ? '999+' : String(n))

const item = (id: ObserveItem['id'], count: string | null): ObserveItem => {
  const { label, icon, to } = MENU_ENTRIES[id]
  return { id, label, icon, to, count }
}

export const observeItems = (
  counts: Counts | null,
  enabled: { sentry: boolean; monolog: boolean; genai?: boolean; mcp?: boolean; mqtt?: boolean; checks?: boolean }
): ObserveItem[] => {
  const items: ObserveItem[] = []
  if (enabled.sentry) {
    items.push(item('errors', shown(counts?.errors)), item('traces', shown(counts?.traces)))
  }
  // The Logs page is one stream of Monolog, Sentry and OTel logs (#9258): there
  // with either module on (OTel logs come in through the Sentry module).
  if (enabled.monolog || enabled.sentry) {
    items.push(item('logs', shown(counts?.logs)))
  }
  if (enabled.genai) {
    items.push(item('llm-calls', null))
  }
  if (enabled.mcp) {
    items.push(item('mcp', null))
  }
  if (enabled.mqtt) {
    items.push(item('mqtt', null))
  }
  if (enabled.checks) {
    items.push(item('checks', null))
  }
  return items
}

// Which pages light up an item.
export const OBSERVE_ROUTES: Record<ObserveItem['id'], RouteName[]> = {
  errors: [RouteName.SentryExceptions, RouteName.SentryExceptionDetail],
  traces: [RouteName.Traces, RouteName.SentryTraceDetail],
  logs: [RouteName.Logs],
  'llm-calls': [RouteName.LlmCalls, RouteName.LlmChat],
  mcp: MENU_ENTRIES.mcp.routes,
  mqtt: MENU_ENTRIES.mqtt.routes,
  checks: [RouteName.Checks]
}
