import { RouteName } from '@/shared/types'

// The «Observe» menu group (#9245, design #9236 A): the data kinds, whatever
// sent them. One model for the menu variants; B and C lay it out their way.
export type ObserveItem = {
  id: 'errors' | 'traces' | 'logs'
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
  enabled: { sentry: boolean; monolog: boolean }
): ObserveItem[] => {
  const items: ObserveItem[] = []
  if (enabled.sentry) {
    items.push(
      { id: 'errors', label: 'Errors', icon: 'sentry', to: { name: RouteName.SentryExceptions }, count: shown(counts?.errors) },
      { id: 'traces', label: 'Traces', icon: 'trace', to: { name: RouteName.Traces }, count: shown(counts?.traces) }
    )
  }
  // The Logs page is one stream of Monolog, Sentry and OTel logs (#9258): there
  // with either module on (OTel logs come in through the Sentry module).
  if (enabled.monolog || enabled.sentry) {
    items.push({ id: 'logs', label: 'Logs', icon: 'monolog', to: { name: RouteName.Logs }, count: shown(counts?.logs) })
  }
  return items
}

// Which pages light up an item.
export const OBSERVE_ROUTES: Record<ObserveItem['id'], RouteName[]> = {
  errors: [RouteName.SentryExceptions, RouteName.SentryExceptionDetail],
  traces: [RouteName.Traces, RouteName.SentryTraceDetail],
  logs: [RouteName.Logs]
}
