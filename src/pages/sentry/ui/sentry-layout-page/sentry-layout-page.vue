<script lang="ts" setup>
import { useMediaQuery, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  LayoutBase,
  LayoutSidebar,
  OBSERVABILITY_PHONE_QUERY,
  ObservabilityTabs,
  SetupHelpButton,
  observabilityTabOf
} from '@/widgets/ui'
import { SentrySubNav, type SentryTab } from '@/entities/sentry'
import { useEvents } from '@/shared/lib/use-events'
import { useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'
import { AppHeader, provideHeaderToolbar } from '@/shared/ui'
import { SentryBar } from '../sentry-bar'

useTitle('Sentry | Buggregator')

// The trace detail page has a visible h1 of its own.
const HEADINGS: Partial<Record<string, string>> = {
  [RouteName.SentryExceptions]: 'Sentry exceptions',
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
const route = useRoute()
const heading = computed(() => HEADINGS[String(route.name)] ?? '')
const tab = computed(() => TAB_OF_ROUTE[String(route.name)] ?? '')
// Menu variant C (#9246): the exceptions list opened as the Errors tab, and
// the trace page, sit under «Observability» with its tabs.
const { navVariant } = storeToRefs(useSettingsStore())
const isObservability = computed(
  () => navVariant.value === 'c' && observabilityTabOf(route.name, route.query) !== null
)
const isPhone = useMediaQuery(OBSERVABILITY_PHONE_QUERY)
const isTrace = computed(() => route.name === RouteName.SentryTraceDetail)

// The lists with a bar of this page. Metrics and Queues have their own; cron
// jobs and the pages of one job are of no period.
const BAR_ROUTES: Partial<Record<string, SentryTab>> = {
  [RouteName.SentryExceptions]: 'exceptions',
  [RouteName.SentryTraces]: 'traces',
  [RouteName.SentryLogs]: 'logs',
  [RouteName.SentryFeedback]: 'feedback'
}
const barTab = computed(() => BAR_ROUTES[String(route.name)])

// «How to set up» on every Sentry tab once Sentry has events (#5941).
const { getItemsCount } = useEvents()
const hasSentryEvents = computed(() => getItemsCount.value(EventTypes.Sentry) > 0)
// Crons and Queues have their own setup help, always there.
const OWN_SETUP: Partial<Record<SentryTab, { id: string; title: string }>> = {
  crons: { id: 'crons', title: 'Crons' },
  queues: { id: 'queues', title: 'Queues' }
}
const ownSetup = computed(() => (tab.value ? OWN_SETUP[tab.value] : undefined))
const setupSection = computed(() => ownSetup.value ?? { id: 'sentry', title: 'Sentry' })

// Row 2 of the header is the trace page's: it puts its views there itself.
provideHeaderToolbar()
</script>

<template>
  <LayoutBase :heading="heading">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <AppHeader>
        <RouterLink
          :to="{ name: RouteName.Home }"
          class="nav__crumb"
        >
          Home
        </RouterLink>

        <span
          class="nav__sep"
          aria-hidden="true"
        >/</span>

        <span
          v-if="isObservability"
          class="nav__crumb nav__current"
        >Observability</span>
        <RouterLink
          v-else
          to="/sentry/exceptions"
          class="nav__crumb nav__current"
        >
          Sentry
        </RouterLink>

        <!-- The sections; on a phone they fill row 1 and scroll sideways. -->
        <template #tabs>
          <ObservabilityTabs v-if="isObservability && !isPhone" />
          <SentrySubNav
            v-else-if="!isObservability"
            :current="tab"
          />
        </template>

        <template #controls>
          <SetupHelpButton
            v-if="hasSentryEvents || ownSetup"
            :key="setupSection.id"
            :section-id="setupSection.id"
            :section-title="setupSection.title"
          />
        </template>

        <template
          v-if="isTrace"
          #toolbar
        />
      </AppHeader>
    </template>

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
    <RouterView />
  </LayoutBase>
</template>

<style lang="scss" scoped>
.sentry-layout__obs-tabs {
  @apply px-4 pt-3;
}
</style>
