import type { RouteLocationRaw } from 'vue-router'
import { eventLink } from '@/shared/lib/event-link'
import { EventTypes, isEventType, RouteName } from '@/shared/types'
import type { McpInsideItem, McpTie } from '../types'

/** Where something that happened inside a call is shown whole. */
export const insideLink = ({ type, id, kind }: McpInsideItem, traceId: string | null): RouteLocationRaw | undefined => {
  if (isEventType(type)) return eventLink({ type, uuid: id })
  if (!traceId) return undefined
  // The Logs page shows the last hour unless told otherwise.
  return kind === 'log'
    ? { name: RouteName.Logs, query: { trace: traceId, window: 'all' } }
    : { name: RouteName.SentryTraceDetail, params: { traceId } }
}

const KINDS: Record<string, string> = {
  exception: 'Error',
  transaction: 'Request',
  span: 'Step',
  log: 'Log',
  http: 'HTTP',
  mail: 'Mail',
  dump: 'Dump',
  profile: 'Profile',
  [EventTypes.Sms]: 'SMS'
}
export const insideKind = (kind: string) => KINDS[kind] ?? kind

/** How sure it is that something belongs to a call. */
export const TIES: Record<McpTie, { word: string; why: string }> = {
  trace: { word: 'Exact', why: 'the same trace id in the call and inside the server' },
  time: { word: 'Looks related', why: 'it happened at the same moment, nothing else proves it' }
}
