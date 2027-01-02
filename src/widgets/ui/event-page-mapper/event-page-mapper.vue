<script lang="ts" setup generic="T">
import { computed, type Component } from 'vue'
import { CspPage } from '@/entities/csp'
import { HtmlPage } from '@/entities/html'
import { HttpDumpPage } from '@/entities/http-dump'
import { InspectorPage } from '@/entities/inspector'
import { McpPage } from '@/entities/mcp-event'
import { MonologPage } from '@/entities/monolog'
import { MqttPage } from '@/entities/mqtt-event'
import { PluginPage } from '@/entities/plugin'
import { ProfilerPage } from '@/entities/profiler'
import { RayPage } from '@/entities/ray'
import { SentryPage } from '@/entities/sentry'
import { SmsPage } from '@/entities/sms'
import { SmtpPage } from '@/entities/smtp'
import { VarDumpPage } from '@/entities/var-dump'
import { XdebugTracePage } from '@/entities/xdebug-trace'
import { useRequestContext } from '@/shared/lib/request-context'
import { type ServerEvent, EventTypes } from '@/shared/types'
import { provideExtraSections, type EventSection } from '@/shared/ui'
import { useNormalizedEvent } from '../event-normalizers'
import { MakeCard } from '../make-card'
import { PreviewCardDefault } from '../preview-card-default'
import { useSameRequestSections } from '../same-request'

type Props = {
  event: ServerEvent<T>
  // Around the event, given by whoever has asked for its request already.
  extra?: EventSection[]
}

const props = defineProps<Props>()

const PAGES: Partial<Record<string, Component>> = {
  [EventTypes.Sentry]: SentryPage,
  [EventTypes.Monolog]: MonologPage,
  [EventTypes.VarDump]: VarDumpPage,
  [EventTypes.RayDump]: RayPage,
  [EventTypes.Smtp]: SmtpPage,
  [EventTypes.Profiler]: ProfilerPage,
  [EventTypes.Inspector]: InspectorPage,
  [EventTypes.HttpDump]: HttpDumpPage,
  [EventTypes.Sms]: SmsPage,
  [EventTypes.XdebugTrace]: XdebugTracePage,
  [EventTypes.Csp]: CspPage,
  [EventTypes.Html]: HtmlPage,
  [EventTypes.Plugin]: PluginPage,
  [EventTypes.Mcp]: McpPage,
  [EventTypes.Mqtt]: MqttPage
}

const normalize = useNormalizedEvent()
const view = computed(() => PAGES[props.event.type] ?? PreviewCardDefault)
const normalized = computed(() => normalize(props.event))

// The same for every type: what else belongs to the request of the event.
const own = props.extra
  ? undefined
  : useSameRequestSections(useRequestContext(() => ({ uuid: props.event.uuid }))).sections
const sections = computed(() => props.extra ?? own?.value ?? [])
const { placed } = provideExtraSections(sections)
</script>

<template>
  <component
    :is="view"
    :event="normalized"
  >
    <template
      v-if="event.type === EventTypes.HttpDump"
      #actions
    >
      <MakeCard
        :key="String(event.uuid)"
        :event="event"
      />
    </template>
  </component>
  <!-- A page that is not built of sections yet: under it. -->
  <aside
    v-if="!placed && sections.length"
    class="event-page-extra"
    aria-label="More about the event"
  >
    <component
      :is="section.component"
      v-for="section in sections"
      :key="section.id"
      v-bind="section.props"
    />
  </aside>
</template>

<style lang="scss" scoped>
.event-page-extra {
  display: grid;
  gap: 12px;
  flex: none;
  max-width: 640px;
  padding: 12px 24px 64px;
}
</style>
