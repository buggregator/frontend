<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { EventFeed, NoEventsYet } from '@/widgets/ui'
import {
  errorGroupRow,
  useOpenedErrors,
  useSentryExceptions,
  onSentryEvent,
  SentryExceptionGroupCard,
  SentryNoExceptions,
  useSentryCounts,
  useSentryFilters,
  useSentryShown
} from '@/entities/sentry'
import { usePane, usePaneTitle, useRowList } from '@/shared/lib/shell'
import { DEFAULT_PERIOD, useEventsStore } from '@/shared/stores'
import { EventTypes, type ServerEvent } from '@/shared/types'
import { RowList, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { useGroupIds } from '../../lib/use-group-ids'

usePaneTitle('Errors | Buggregator')

const emit = defineEmits<{ count: [{ shown: number; total: number } | null] }>()

const {
  grouped,
  groupedItems,
  hasLoaded,
  error,
  isInitialLoading,
  total,
  page,
  filters,
  fetchList
} = useSentryExceptions()

// View and level come from the filter button in the Sentry header (#5980).
const sentryFilters = useSentryFilters()
grouped.value = sentryFilters.exceptionsView === 'grouped'
filters.level = sentryFilters.exceptionsLevel || null

watch(
  () => sentryFilters.exceptionsView,
  (view) => {
    grouped.value = view === 'grouped'
  }
)

watch(
  () => sentryFilters.exceptionsLevel,
  (level) => {
    filters.level = level || null
    page.value = 1
    if (grouped.value) fetchList()
  }
)

// The timeline is the live event feed: the level is matched in the browser,
// over the events this page has loaded (Group by type asks the server).
const levelFilter = computed(() => {
  const level = sentryFilters.exceptionsLevel
  if (!level) return undefined
  return (event: ServerEvent<unknown>) => (event.payload as { level?: string })?.level === level
})

// The groups are no part of the exceptions the tab counts.
const feed = ref({ shown: 0, total: 0 })
useSentryShown('exceptions', () =>
  !grouped.value && feed.value.shown < feed.value.total ? feed.value.shown : undefined
)

// The groups count something else than the errors of the menu.
watch([grouped, feed], () => emit('count', grouped.value ? null : feed.value), { immediate: true })

watch(grouped, () => {
  if (grouped.value) fetchList()
})

// Refetch on a project or period change: both are mixed into the request in
// use-sentry-requests, but neither triggers reactivity on its own.
const eventsStore = useEventsStore()
const { activeProjectKey, period, clears } = storeToRefs(eventsStore)

// Cleared, with «Undo» still on offer: the server has the groups until then.
// A clear of another project, or of one of all that are shown, is not of these.
const isTypeCleared = computed(() =>
  clears.value.some(
    (c) =>
      !c.isByIds &&
      (!c.type || c.type === EventTypes.Sentry) &&
      (!c.project || c.project === activeProjectKey.value)
  )
)

// Errors deleted one by one: a group of one goes with its error. It stays out
// until the server's list without it is here.
const waitingIds = computed(
  () => new Set(clears.value.filter((c) => c.isByIds).flatMap((c) => [...c.ids]))
)
const deletedIds = ref(waitingIds.value)
watch(waitingIds, async (now, before) => {
  if (grouped.value && [...before].some((id) => !now.has(id))) await fetchList()
  deletedIds.value = waitingIds.value
})
const inOrder = computed(() =>
  sentryFilters.exceptionsSort === 'count'
    ? groupedItems.value
    : [...groupedItems.value].sort((a, b) => Date.parse(b.last_seen) - Date.parse(a.last_seen))
)
const groups = computed(() =>
  inOrder.value.filter((g) => g.count > 1 || !deletedIds.value.has(g.sample_event_id))
)
const shownTotal = computed(() => total.value - (groupedItems.value.length - groups.value.length))
// The server gives the most frequent ones only: a new error may not be among them.
const countText = computed(() =>
  total.value > groupedItems.value.length
    ? `The ${groups.value.length} most frequent of ${shownTotal.value} groups`
    : `${shownTotal.value} group${shownTotal.value !== 1 ? 's' : ''}`
)
const isCleared = computed(
  () => isTypeCleared.value || (groupedItems.value.length > 0 && !groups.value.length)
)
watch(isTypeCleared, (is) => {
  if (!is && grouped.value) fetchList()
})

watch([activeProjectKey, period], () => {
  page.value = 1
  hasLoaded.value = false // a filter change is a user action: show the loading state
  if (grouped.value) fetchList()
})

// No exception yet, but traces or logs arrived (#9237): say so and link
// there instead of the setup guide. SentrySubNav fetches the counts for the
// current project and period; the page reads the same ones.
const { counts, loaded: countsLoaded } = useSentryCounts()
const otherTelemetry = computed(() => (counts.value.traces ?? 0) + (counts.value.logs ?? 0) > 0)

// An error sent without an id has no page: as a row it would open nothing.
const { isOpened } = useOpenedErrors()
const pane = usePane()
const idOfGroup = useGroupIds(groupedItems, computed(() => pane?.openId.value))
const rows = computed(() =>
  (isCleared.value ? [] : groups.value)
    .filter((group) => group.sample_event_id)
    .map((group) => errorGroupRow({ ...group, sample_event_id: idOfGroup(group) }, isOpened))
)
const asRows = useRowList(() => rows.value, () => isInitialLoading.value, () => (grouped.value ? {} : undefined))

onMounted(() => {
  if (grouped.value) fetchList()
})

onSentryEvent(() => {
  if (grouped.value) fetchList()
}, ['error'])
</script>

<template>
  <div class="sentry-exceptions-page">
    <!-- Grouped mode -->
    <div
      v-if="grouped"
      class="sentry-exceptions-page__list"
    >
      <!-- The placeholder is for the first load only: on a WebSocket-driven
           refresh the list stays in place, otherwise the UI flickers on every
           incoming event. -->
      <SkeletonLoader
        v-if="isInitialLoading"
        variant="card"
        :rows="6"
        aria-label="Loading exceptions"
      />

      <StatusPanel
        v-else-if="error"
        tone="error"
        title="Could not load exceptions"
        :text="error"
        action-label="Try again"
        @action="fetchList"
      />

      <StatusPanel
        v-else-if="isCleared"
        :title="isTypeCleared ? 'Errors cleared' : 'Error deleted'"
        :text="isTypeCleared ? 'Favorites and new errors show here once «Undo» is over.' : 'Nothing else is in this list.'"
        data-test="grouped-cleared"
      />

      <RowList
        v-else-if="asRows && rows.length > 0"
        label="Errors, equal ones together"
        :rows="rows"
      />
      <ul
        v-else-if="groups.length > 0"
        class="sentry-exceptions-page__groups"
      >
        <li
          v-for="group in groups"
          :key="group.fingerprint"
        >
          <SentryExceptionGroupCard :group="group" />
        </li>
      </ul>

      <!-- No exception yet: how to send the first one (#5941). A level that
           matches nothing says so, with a way back (the level sits behind the
           filter button). -->
      <!-- Wait for the counts: the setup guide would flash before them. -->
      <SkeletonLoader
        v-else-if="!sentryFilters.exceptionsLevel && !countsLoaded"
        variant="card"
        :rows="6"
        aria-label="Loading exceptions"
        data-test="sentry-counts-wait"
      />

      <StatusPanel
        v-else-if="!sentryFilters.exceptionsLevel && period !== DEFAULT_PERIOD"
        title="No errors in this period"
        text="There are older ones, or none came yet."
        action-label="Show all time"
        data-test="grouped-period-empty"
        @action="eventsStore.setPeriod(DEFAULT_PERIOD)"
      />

      <SentryNoExceptions
        v-else-if="!sentryFilters.exceptionsLevel && otherTelemetry"
        :traces="counts.traces"
        :logs="counts.logs"
      />

      <NoEventsYet
        v-else-if="!sentryFilters.exceptionsLevel"
        section-id="sentry"
        section-title="Sentry"
        title="No errors yet"
        text="Good news, or your app is not connected."
      />

      <StatusPanel
        v-else
        :title="`No ${sentryFilters.exceptionsLevel} exceptions`"
        action-label="Show all levels"
        data-test="grouped-level-empty"
        @action="sentryFilters.exceptionsLevel = ''"
      />

      <div
        v-if="!isInitialLoading && !isCleared && shownTotal > 0"
        class="sentry-exceptions-page__footer"
      >
        {{ countText }}{{
          groupedItems.length > 0
            ? asRows ? '. Orange: you have not opened the error this row leads to.' : '. An orange bar: you have not opened the error this row leads to.'
            : ''
        }}
      </div>
    </div>

    <!-- Timeline mode — reuses existing layout-preview-events with type filter -->
    <EventFeed
      v-else
      :type="EventTypes.Sentry"
      title="Errors"
      :filter="levelFilter"
      :filter-empty="{
        title: `No ${sentryFilters.exceptionsLevel} exceptions`,
        text: 'The level is matched over the events loaded on this page. Group by type searches all of them.',
        action: 'Show all levels'
      }"
      @count="(shown, total) => (feed = { shown, total })"
      @clear-filter="sentryFilters.exceptionsLevel = ''"
    >
      <template
        v-if="otherTelemetry || !countsLoaded"
        #empty
      >
        <SkeletonLoader
          v-if="!countsLoaded"
          variant="card"
          :rows="6"
          aria-label="Loading exceptions"
          data-test="sentry-counts-wait"
        />
        <SentryNoExceptions
          v-else
          :traces="counts.traces"
          :logs="counts.logs"
        />
      </template>
    </EventFeed>
  </div>
</template>

<style lang="scss" scoped>
.sentry-exceptions-page {
  @apply flex flex-col h-full;
}

.sentry-exceptions-page__list {
  flex: 1;
  overflow: auto;
}

.sentry-exceptions-page__groups {
  max-width: 1400px;
  margin: 12px 16px 0;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  container-type: inline-size;

  > li + li {
    border-top: 1px solid var(--edge);
  }
}

.sentry-exceptions-page__footer {
  padding: 10px 16px 16px;
  color: var(--text-3);
  font-size: 12px;
}

@media (max-width: 700px) {
  .sentry-exceptions-page__groups {
    margin: 10px 10px 0;
  }
}
</style>
