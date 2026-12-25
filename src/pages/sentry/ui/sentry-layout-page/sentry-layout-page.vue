<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  FeedControls,
  OBSERVABILITY_PHONE_QUERY,
  ObservabilityTabs,
  PageFrame,
  SetupHelpButton,
  observabilityTabOf,
  type FrameLink
} from '@/widgets/ui'
import { SentrySubNav, type SentryTab } from '@/entities/sentry'
import { useNavVariant, usePane, usePaneTitle, useShell } from '@/shared/lib/shell'
import { useEvents } from '@/shared/lib/use-events'
import { EventTypes, RouteName } from '@/shared/types'
import { SentryBar } from '../sentry-bar'

const HEADINGS: Partial<Record<string, string>> = {
  [RouteName.SentryExceptions]: 'Errors',
  [RouteName.SentryTraces]: 'Sentry traces',
  [RouteName.SentryLogs]: 'Sentry logs',
  [RouteName.SentryMetrics]: 'Sentry metrics',
  [RouteName.SentryFeedback]: 'Sentry user feedback',
  [RouteName.SentryCrons]: 'Sentry cron jobs',
  [RouteName.SentryCronJob]: 'Sentry cron job',
  [RouteName.SentryQueues]: 'Sentry queue jobs',
  [RouteName.SentryQueueJob]: 'Sentry queue job'
}
const TAB_OF_ROUTE: Partial<Record<string, SentryTab>> = {
  [RouteName.SentryExceptions]: 'exceptions',
  [RouteName.SentryTraces]: 'traces',
  [RouteName.SentryTraceDetail]: 'traces',
  [RouteName.SentryLogs]: 'logs',
  [RouteName.SentryMetrics]: 'metrics',
  [RouteName.SentryFeedback]: 'feedback',
  [RouteName.SentryCrons]: 'crons',
  [RouteName.SentryCronJob]: 'crons',
  [RouteName.SentryQueues]: 'queues',
  [RouteName.SentryQueueJob]: 'queues'
}
// The visible title. «Exceptions» are «Errors» wherever a menu names them.
const TITLES: Partial<Record<string, string>> = {
  [RouteName.SentryExceptions]: 'Errors',
  [RouteName.SentryTraces]: 'Traces',
  [RouteName.SentryTraceDetail]: 'Trace',
  [RouteName.SentryLogs]: 'Logs',
  [RouteName.SentryMetrics]: 'Metrics',
  [RouteName.SentryFeedback]: 'User feedback',
  [RouteName.SentryCrons]: 'Crons',
  [RouteName.SentryCronJob]: 'Cron job',
  [RouteName.SentryQueues]: 'Queues',
  [RouteName.SentryQueueJob]: 'Queue job'
}
// The list a page of one thing belongs to.
const LISTS: Partial<Record<string, FrameLink>> = {
  [RouteName.SentryTraceDetail]: { label: 'Traces', to: { name: RouteName.Traces } },
  [RouteName.SentryCronJob]: { label: 'Crons', to: { name: RouteName.SentryCrons } },
  [RouteName.SentryQueueJob]: { label: 'Queues', to: { name: RouteName.SentryQueues } }
}
const route = useRoute()
// A page of one thing says its name once it knows it: «POST /checkout».
const ownName = ref('')
// How many the list has, beside the title.
const count = ref<{ shown: number; total: number } | null>(null)
watch(
  () => route.fullPath.split('?')[0],
  () => {
    ownName.value = ''
    count.value = null
  },
  { flush: 'sync' }
)
const title = computed(() => ownName.value || (TITLES[String(route.name)] ?? 'Sentry'))
const crumbs = computed(() => {
  const list = LISTS[String(route.name)]
  return list ? [list] : []
})
const heading = computed(() => ownName.value || (HEADINGS[String(route.name)] ?? title.value))
const tab = computed(() => TAB_OF_ROUTE[String(route.name)] ?? '')
// Menu variant C (#9246): the exceptions list opened as the Errors tab, and
// the trace page, sit under «Observability» with its tabs.
const navVariant = useNavVariant()
const isObservability = computed(
  () => navVariant.value === 'c' && observabilityTabOf(route.name, route.query) !== null
)
const isPhone = useMediaQuery(OBSERVABILITY_PHONE_QUERY)
const isTrace = computed(() => route.name === RouteName.SentryTraceDetail)
const traceId = computed(() => String(route.params?.traceId ?? ''))
usePaneTitle(
  computed(() => `${isTrace.value ? `Trace ${traceId.value}` : 'Sentry'} | Buggregator`)
)
// A shell that shows an event with all its request did shows a trace so too.
const shell = useShell()

// The lists with a bar of this page. Metrics and Queues have their own; cron
// jobs and the pages of one job are of no period.
const BAR_ROUTES: Partial<Record<string, SentryTab>> = {
  [RouteName.SentryExceptions]: 'exceptions',
  [RouteName.SentryTraces]: 'traces',
  [RouteName.SentryLogs]: 'logs',
  [RouteName.SentryFeedback]: 'feedback'
}
// What is opened from a list has no filters of its own.
const isDetail = usePane()?.name === 'detail'
const barTab = computed(() => isDetail ? undefined : BAR_ROUTES[String(route.name)])

// «How to connect» on every Sentry tab once Sentry has events (#5941).
const { getItemsCount } = useEvents()
const hasSentryEvents = computed(() => getItemsCount.value(EventTypes.Sentry) > 0)
// Crons and Queues have their own setup help, always there.
const OWN_SETUP: Partial<Record<SentryTab, { id: string; title: string }>> = {
  crons: { id: 'crons', title: 'Crons' },
  queues: { id: 'queues', title: 'Queues' }
}
const ownSetup = computed(() => (tab.value ? OWN_SETUP[tab.value] : undefined))
const setupSection = computed(() => ownSetup.value ?? { id: 'sentry', title: 'Sentry' })
</script>

<template>
  <component
    :is="shell.event"
    v-if="isTrace && shell?.event"
    event-id=""
    :trace-id="traceId"
    :event="null"
    :is-missing="false"
    list="/traces"
    title="Traces"
    kind="Trace"
  />
  <PageFrame
    v-else
    :title="title"
    :title-hint="ownName || undefined"
    :crumbs="crumbs"
    :heading="heading"
    :toolbar="isTrace"
    :count="count?.total ? { ...count, inTabs: true } : null"
  >
    <!-- The sections; on a phone they fill row 1 and scroll sideways. -->
    <template #tabs>
      <ObservabilityTabs v-if="isObservability && !isPhone" />
      <SentrySubNav
        v-else-if="!isObservability"
        :current="tab"
      />
    </template>

    <template #controls>
      <FeedControls
        v-if="tab === 'exceptions'"
        :type="EventTypes.Sentry"
        title="Errors"
        without-help
      />
      <SetupHelpButton
        v-if="hasSentryEvents || ownSetup"
        :key="setupSection.id"
        :section-id="setupSection.id"
        :section-title="setupSection.title"
      />
    </template>

    <!-- The errors and a trace scroll in a pane of their own, under the bar. -->
    <div :class="tab === 'exceptions' || isTrace ? 'sentry-layout__pane' : 'sentry-layout__flow'">
      <ObservabilityTabs
        v-if="isObservability && isPhone"
        class="sentry-layout__obs-tabs"
        block
      />
      <!-- A bar per list: its undo is not for the next one. -->
      <SentryBar
        v-if="barTab"
        :key="barTab"
        :tab="barTab"
      />
      <!-- Beside a list one trace follows another: each is a page anew. -->
      <RouterView
        :key="traceId"
        v-slot="{ Component }"
      >
        <component
          :is="Component"
          @name="ownName = $event"
          @count="count = $event"
        />
      </RouterView>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
// As tall as the window leaves: the page in it takes what the bar does not.
.sentry-layout__pane {
  @apply flex flex-col h-full;

  > :last-child {
    @apply flex-1 min-h-0;
  }
}

// The window scrolls it: a page as tall as the window would stick out by the bar.
.sentry-layout__flow > :last-child {
  height: auto;
}

.sentry-layout__obs-tabs {
  @apply px-4 pt-3;
}
</style>
