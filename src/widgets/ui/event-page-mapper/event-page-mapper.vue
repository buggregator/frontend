<script lang="ts" setup generic="T">
import { computed, type Component } from 'vue'
import { CspPage } from '@/entities/csp'
import { HtmlPage } from '@/entities/html'
import { HttpDumpPage } from '@/entities/http-dump'
import { InspectorPage } from '@/entities/inspector'
import { MonologPage } from '@/entities/monolog'
import { ProfilerPage } from '@/entities/profiler'
import { RayPage } from '@/entities/ray'
import { SentryPage } from '@/entities/sentry'
import { SmsPage } from '@/entities/sms'
import { SmtpPage } from '@/entities/smtp'
import { VarDumpPage } from '@/entities/var-dump'
import { XdebugTracePage } from '@/entities/xdebug-trace'
import { type ServerEvent, EventTypes } from '@/shared/types'
import { useNormalizedEvent } from '../event-normalizers'
import { PreviewCardDefault } from '../preview-card-default'

type Props = {
  event: ServerEvent<T>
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
  [EventTypes.Html]: HtmlPage
}

const normalize = useNormalizedEvent()
const view = computed(() => PAGES[props.event.type] ?? PreviewCardDefault)
const normalized = computed(() => normalize(props.event))
</script>

<template>
  <component
    :is="view"
    :event="normalized"
  />
</template>
