<script lang="ts" setup generic="T">
import { computed, type Component } from 'vue'
import { PreviewCard as PreviewBroadcast } from '@/entities/broadcast'
import { PreviewCard as PreviewCsp } from '@/entities/csp'
import { PreviewCard as PreviewHtml } from '@/entities/html'
import { PreviewCard as PreviewHttpDump } from '@/entities/http-dump'
import { PreviewCard as PreviewInspector } from '@/entities/inspector'
import { PreviewCard as PreviewMcp } from '@/entities/mcp-event'
import { PreviewCard as PreviewMonolog } from '@/entities/monolog'
import { PreviewCard as PreviewMqtt } from '@/entities/mqtt-event'
import { PreviewCard as PreviewPlugin } from '@/entities/plugin'
import { PreviewCard as PreviewProfiler } from '@/entities/profiler'
import { PreviewCard as PreviewRay } from '@/entities/ray'
import { PreviewCard as PreviewSentry } from '@/entities/sentry'
import { PreviewCard as PreviewSms } from '@/entities/sms'
import { PreviewCard as PreviewSMTP } from '@/entities/smtp'
import { PreviewCard as PreviewVarDump } from '@/entities/var-dump'
import { PreviewCard as PreviewXdebugTrace } from '@/entities/xdebug-trace'
import { type ServerEvent, EventTypes } from '@/shared/types'
import { useNormalizedEvent } from '../event-normalizers'
import { PreviewCardDefault } from '../preview-card-default'

type Props = {
  event: ServerEvent<T>
}

const props = defineProps<Props>()

const CARDS: Partial<Record<string, Component>> = {
  [EventTypes.Sentry]: PreviewSentry,
  [EventTypes.SentryTrace]: PreviewSentry,
  [EventTypes.SentryLog]: PreviewSentry,
  [EventTypes.Monolog]: PreviewMonolog,
  [EventTypes.VarDump]: PreviewVarDump,
  [EventTypes.RayDump]: PreviewRay,
  [EventTypes.Smtp]: PreviewSMTP,
  [EventTypes.Profiler]: PreviewProfiler,
  [EventTypes.Inspector]: PreviewInspector,
  [EventTypes.HttpDump]: PreviewHttpDump,
  [EventTypes.Sms]: PreviewSms,
  [EventTypes.Broadcast]: PreviewBroadcast,
  [EventTypes.XdebugTrace]: PreviewXdebugTrace,
  [EventTypes.Csp]: PreviewCsp,
  [EventTypes.Html]: PreviewHtml,
  [EventTypes.Plugin]: PreviewPlugin,
  [EventTypes.Mcp]: PreviewMcp,
  [EventTypes.Mqtt]: PreviewMqtt
}

const normalize = useNormalizedEvent()
const view = computed(() => CARDS[props.event.type] ?? PreviewCardDefault)
const normalized = computed(() => normalize(props.event))
</script>

<template>
  <component
    :is="view"
    :event="normalized"
  />
</template>
