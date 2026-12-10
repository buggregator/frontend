import { EventTypes, type EventType } from '@/shared/types'
import type { KindNavGroup, KindNavItem } from '../layout-sidebar/kind-nav'
import { OBSERVABILITY_MARK } from '../observability-tabs/observability-tabs'

// Home's cards in menu variant B (#9246, design #9236 B): one per data kind,
// from the menu's own model, so the two always agree.
export type KindCard = Pick<KindNavItem, 'id' | 'label' | 'icon' | 'to' | 'empty'> & {
  // The count as shown: «0» when nothing arrived, empty while not known.
  value: string
  // Where the data comes from.
  sources: string[]
}

const SOURCE_NAMES: Partial<Record<EventType, string>> = {
  [EventTypes.Sentry]: 'Sentry',
  [EventTypes.Profiler]: 'Profiler',
  [EventTypes.RayDump]: 'Ray',
  [EventTypes.VarDump]: 'VarDumper',
  [EventTypes.HttpDump]: 'HTTP dump',
  [EventTypes.XdebugTrace]: 'Xdebug',
  [EventTypes.Html]: 'HTML',
  [EventTypes.Csp]: 'CSP',
  [EventTypes.Inspector]: 'Inspector',
  [EventTypes.Smtp]: 'SMTP',
  [EventTypes.Sms]: 'SMS',
  [EventTypes.Broadcast]: 'Broadcast'
}

// Kinds the server stores apart from the feed: what their page collects.
const STORED_SOURCES: Record<string, string[]> = {
  traces: ['Sentry', 'OpenTelemetry'],
  logs: ['Monolog', 'Sentry', 'OpenTelemetry']
}

const CARD_GROUPS = ['app', 'messages']

export const kindCards = (groups: KindNavGroup[], feedCount: (type: EventType) => number): KindCard[] =>
  groups
    .filter((g) => CARD_GROUPS.includes(g.id))
    .flatMap((g) => g.items)
    .map((item) => {
      const withEvents = item.types.filter((t) => feedCount(t) > 0)
      const types = withEvents.length ? withEvents : item.types
      return {
        id: item.id,
        label: item.label,
        icon: item.icon,
        to: item.to,
        empty: item.empty,
        value: item.count ?? (item.empty ? '0' : ''),
        sources: STORED_SOURCES[item.id] ?? types.map((t) => SOURCE_NAMES[t] ?? t)
      }
    })

// Menu variant C (#9246): the Errors card opens the exceptions list as the
// Errors tab of «Observability»; Traces and Logs are its tabs already.
export const toObservability = (card: KindCard): KindCard =>
  card.id === 'errors' && typeof card.to === 'object' && 'name' in card.to
    ? { ...card, to: { ...card.to, query: { [OBSERVABILITY_MARK]: '1' } } }
    : card
