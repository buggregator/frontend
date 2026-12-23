import { RouteName } from '@/shared/types'

// The «Observe» menu group (#9245, design #9236 A): the data kinds, whatever
// sent them. Variant B has its own model by data kind (kind-nav.ts).
export type ObserveItem = {
  id: 'errors' | 'traces' | 'logs' | 'llm-calls'
  label: string
  icon: string
  to: { name: RouteName }
  // null: no number (not loaded yet, or nothing arrived)
  count: string | null
}

type Counts = { errors: number; traces: number; logs: number }

const shown = (n: number | undefined) => (!n ? null : n > 999 ? '999+' : String(n))

export const observeItems = (
  counts: Counts | null,
  enabled: { sentry: boolean; monolog: boolean; genai?: boolean }
): ObserveItem[] => {
  const items: ObserveItem[] = []
  if (enabled.sentry) {
    items.push(
      { id: 'errors', label: 'Errors', icon: 'alert', to: { name: RouteName.SentryExceptions }, count: shown(counts?.errors) },
      { id: 'traces', label: 'Traces', icon: 'trace', to: { name: RouteName.Traces }, count: shown(counts?.traces) }
    )
  }
  // The Logs page is one stream of Monolog, Sentry and OTel logs (#9258): there
  // with either module on (OTel logs come in through the Sentry module).
  if (enabled.monolog || enabled.sentry) {
    items.push({ id: 'logs', label: 'Logs', icon: 'logs', to: { name: RouteName.Logs }, count: shown(counts?.logs) })
  }
  if (enabled.genai) {
    items.push({ id: 'llm-calls', label: 'LLM calls', icon: 'llm', to: { name: RouteName.LlmCalls }, count: null })
  }
  return items
}

// Which pages light up an item.
export const OBSERVE_ROUTES: Record<ObserveItem['id'], RouteName[]> = {
  errors: [RouteName.SentryExceptions, RouteName.SentryExceptionDetail],
  traces: [RouteName.Traces, RouteName.SentryTraceDetail],
  logs: [RouteName.Logs],
  'llm-calls': [RouteName.LlmCalls, RouteName.LlmChat]
}
