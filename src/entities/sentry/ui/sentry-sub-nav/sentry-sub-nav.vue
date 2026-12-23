<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, onMounted, watch } from 'vue'
import { countText } from '@/shared/lib/formats/count-text'
import { logger } from '@/shared/lib/logger'
import { useEventsStore } from '@/shared/stores'
import { Tabs, type TabItem } from '@/shared/ui'
import { useSentryCounts } from '../../lib'
import { useCronMonitors } from '../../lib/crons'
import { useQueueSummary } from '../../lib/queues'
import { onSentryEvent } from '../../lib/use-sentry-events-bus'
import type { SentryTab } from '../../lib/use-sentry-filters'
import { sentryShown } from '../../lib/use-sentry-shown'

// The Sentry sections in the header (#5980): link tabs of the kit, the tab
// name and its count.
// `current`: the tab of the page shown (the trace page belongs to Traces).
const props = defineProps<{ current?: SentryTab | '' }>()

const { counts, fetchCounts } = useSentryCounts()
const { activeProjectKey, period } = storeToRefs(useEventsStore())

// A failed count keeps the last numbers; the page's own list says what failed.
const loadCounts = () =>
  fetchCounts().catch((error) => logger(['UI: Failed to load Sentry counts', error]))

onMounted(loadCounts)

// The counts follow the same project and period as the lists they label.
watch([activeProjectKey, period], loadCounts)

onSentryEvent(loadCounts)

const TABS: { id: SentryTab; label: string; to: string }[] = [
  { id: 'exceptions', label: 'Exceptions', to: '/sentry/exceptions' },
  { id: 'traces', label: 'Traces', to: '/sentry/traces' },
  { id: 'logs', label: 'Logs', to: '/sentry/logs' },
  { id: 'metrics', label: 'Metrics', to: '/sentry/metrics' },
  { id: 'feedback', label: 'Feedback', to: '/sentry/feedback' },
  { id: 'crons', label: 'Crons', to: '/sentry/crons' },
  { id: 'queues', label: 'Queues', to: '/sentry/queues' }
]

// Cron monitors are not in /counts and not in the period: the tab counts the
// monitors of the project (#6617). It shows on every server with /api/crons,
// also with no monitors (its empty state has the setup help); an older
// server answers 404: no tab.
const {
  monitors: cronMonitors,
  unsupported: cronsUnsupported,
  hasLoaded: cronsLoaded,
  error: cronsError
} = useCronMonitors()
const hasCrons = computed(() => cronsLoaded.value && !cronsUnsupported.value && !cronsError.value)

// Queue jobs are not in /counts either: the tab counts the jobs of the
// period from the queues summary (#6713). Like the other tabs it shows when
// there are jobs or it is open; an older server answers 404: no tab.
const { summary: queueSummary, unsupported: queuesUnsupported } = useQueueSummary()

const countOf = (id: SentryTab) => {
  if (id === 'crons') return cronMonitors.value.length
  if (id === 'queues') return queueSummary.value?.jobs ?? 0
  return counts.value[id] ?? 0
}

// Tabs without data stay hidden. Exceptions, Traces and Logs always show
// (#9237): a project that sends only traces or logs must find them.
const ALWAYS_SHOWN: SentryTab[] = ['exceptions', 'traces', 'logs']
const isShown = (id: SentryTab) => {
  if (ALWAYS_SHOWN.includes(id)) return true
  if (id === 'crons') return !cronsUnsupported.value && (hasCrons.value || id === props.current)
  if (id === 'queues') return !queuesUnsupported.value && (countOf(id) > 0 || id === props.current)
  return id === props.current || countOf(id) > 0
}
// The open list while it is filtered: «13 of 500».
const labelOf = (id: SentryTab) => {
  const count = countOf(id)
  const shown = id === props.current ? sentryShown[id] : undefined
  if (shown !== undefined && shown <= count) return countText(shown, count)
  return count > 0 ? count : null
}
const tabs = computed<TabItem[]>(() =>
  TABS.filter((t) => isShown(t.id)).map((t) => ({
    ...t,
    count: labelOf(t.id)
  }))
)
</script>

<template>
  <Tabs
    as="link"
    :tabs="tabs"
    :current="current || undefined"
    label="Sentry"
    test-prefix="sentry-tab-"
  />
</template>
