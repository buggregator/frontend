import { useBroadcast } from '@/entities/broadcast'
import { normalizeCspEvent } from '@/entities/csp'
import { normalizeHtmlEvent } from '@/entities/html'
import { useHttpDump } from '@/entities/http-dump'
import { useInspector } from '@/entities/inspector'
import { normalizeMcpEvent } from '@/entities/mcp-event'
import { useMonolog } from '@/entities/monolog'
import { normalizeMqttEvent } from '@/entities/mqtt-event'
import { normalizePluginEvent } from '@/entities/plugin'
import { useProfiler } from '@/entities/profiler'
import { useRay } from '@/entities/ray'
import { useSentry } from '@/entities/sentry'
import { useSms } from '@/entities/sms'
import { useSmtp } from '@/entities/smtp'
import { useVarDump } from '@/entities/var-dump'
import { normalizeXdebugTraceEvent } from '@/entities/xdebug-trace'
import { useEvents } from '@/shared/lib/use-events'
import { EventTypes, type NormalizedEvent, type ServerEvent } from '@/shared/types'

type Normalize = (event: ServerEvent<never>) => NormalizedEvent<unknown>

// How each type of event is read, for its card and for its page: one list.
const byType = () => {
  const { normalizeSentryEvent } = useSentry()
  return {
    [EventTypes.Sentry]: normalizeSentryEvent,
    [EventTypes.SentryTrace]: normalizeSentryEvent,
    [EventTypes.SentryLog]: normalizeSentryEvent,
    [EventTypes.Monolog]: useMonolog().normalizeMonologEvent,
    [EventTypes.VarDump]: useVarDump().normalizeVarDumpEvent,
    [EventTypes.RayDump]: useRay().normalizeRayEvent,
    [EventTypes.Smtp]: useSmtp().normalizeSmtpEvent,
    [EventTypes.Profiler]: useProfiler().normalizeProfilerEvent,
    [EventTypes.Inspector]: useInspector().normalizeInspectorEvent,
    [EventTypes.HttpDump]: useHttpDump().normalizeHttpDumpEvent,
    [EventTypes.Sms]: useSms().normalizeSmsEvent,
    [EventTypes.Broadcast]: useBroadcast().normalizeBroadcastEvent,
    [EventTypes.XdebugTrace]: normalizeXdebugTraceEvent,
    [EventTypes.Csp]: normalizeCspEvent,
    [EventTypes.Html]: normalizeHtmlEvent,
    [EventTypes.Plugin]: normalizePluginEvent,
    [EventTypes.Mcp]: normalizeMcpEvent,
    [EventTypes.Mqtt]: normalizeMqttEvent
  } as Partial<Record<string, Normalize>>
}

export const useNormalizedEvent = () => {
  const normalizers = byType()
  const { normalizeUnknownEvent } = useEvents()
  return (event: ServerEvent<unknown>): NormalizedEvent<unknown> =>
    (normalizers[event.type] ?? (normalizeUnknownEvent as Normalize))(event as ServerEvent<never>)
}
