<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import { PAGES_SETTINGS } from '@/shared/constants'
import { facetLabel } from '@/shared/lib/feed-filters'
import { DEFAULT_PERIOD, useEventsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'
import { EventTile, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { NoEventsYet, hasSetupHelp } from '../setup-guide'
import type { FeedProps } from './use-feed-events'

const NoPluginCards = defineAsyncComponent(() => import('./no-plugin-cards.vue'))

// What stands in place of a list of events that has nothing to show, and why.
const props = defineProps<FeedProps & { search: string; hasSticky?: boolean; skeleton?: 'card' | 'rows' }>()
const emit = defineEmits<{ 'clear-filter': [] }>()

const router = useRouter()
const eventsStore = useEventsStore()
const { events, searchQuery, filters: feedFilters, period } = storeToRefs(eventsStore)

const feedFiltersText = computed(() =>
  feedFilters.value.map((f) => `${facetLabel(f.key)} ${f.not ? '≠' : '='} ${f.value}`).join(' · ')
)

// Names that are plain words inside a sentence.
const IN_TEXT: Partial<Record<string, string>> = {
  [EventTypes.Smtp]: 'mails',
  [EventTypes.VarDump]: 'var dumps',
  [EventTypes.XdebugTrace]: 'function traces'
}
// «No CSP reports yet», «No mails yet», but «No Ray events yet».
const nothingYet = computed(() => {
  if (props.type === EventTypes.Sentry) {
    return { title: 'No errors yet', text: 'Good news, or your app is not connected.' }
  }
  const name = IN_TEXT[props.type] ?? PAGES_SETTINGS[props.type].sidebarTitle
  return { title: `No ${name.endsWith('s') ? name : `${name} events`} yet` }
})

// A failed or running load is not "waiting for events", and an empty search or
// empty favorites say so instead of the SDK setup welcome.
// A search is checked before Favorites: pinned events that do not match the
// search are still favorites.
const emptyView = computed(() => {
  // Of its own kind: nobody knows yet whether the server has some.
  const { state } = eventsStore.feedLoad(props.type)
  const isKnown = eventsStore.listState === 'loading' && events.value.length > 0
  if (state === 'loading' && !isKnown) return 'loading'
  if (props.search.trim()) return 'no-match'
  if (props.favoritesOnly) return 'no-favorites'
  if (feedFilters.value.length) return 'no-feed-filter-match'
  // The page's own filter is on: events may exist, the guide would mislead.
  if (props.filter) return 'no-filter-match'
  return 'welcome'
})
</script>

<template>
  <SkeletonLoader
    v-if="emptyView === 'loading'"
    :variant="skeleton ?? 'card'"
    :rows="skeleton === 'rows' ? 12 : 6"
    aria-label="Loading events"
  />

  <StatusPanel
    v-else-if="emptyView === 'no-favorites'"
    title="No favorites yet"
    text="The star on an event keeps it here. Favorites also survive Clear."
    action-label="Open all events"
    @action="router.push({ name: RouteName.Home })"
  />

  <StatusPanel
    v-else-if="emptyView === 'no-match'"
    :title="`No events match “${search.trim()}”`"
    action-label="Clear search"
    @action="searchQuery = ''"
  />

  <StatusPanel
    v-else-if="emptyView === 'no-feed-filter-match'"
    title="No events match these filters"
    :text="`${feedFiltersText}. New events that match show up here.`"
    action-label="Clear all filters"
    data-test="feed-filters-empty"
    @action="eventsStore.setFilters([])"
  />

  <StatusPanel
    v-else-if="emptyView === 'no-filter-match'"
    :title="filterEmpty?.title ?? 'No events match the filter'"
    :text="filterEmpty?.text"
    :action-label="filterEmpty?.action ?? 'Clear the filter'"
    data-test="feed-filter-empty"
    @action="emit('clear-filter')"
  />

  <StatusPanel
    v-else-if="hasSticky"
    title="No other events yet"
    text="New events show up here, under the ones kept on top."
    data-test="sticky-only"
  />

  <!-- Before «nothing yet»: that is not known while a period is chosen. -->
  <StatusPanel
    v-else-if="period !== DEFAULT_PERIOD"
    title="No events in this period"
    text="There are older ones, or none came yet."
    action-label="Show all time"
    data-test="empty-period"
    @action="eventsStore.setPeriod(DEFAULT_PERIOD)"
  />

  <!-- A page's own empty state (Sentry exceptions with traces or logs
       arrived, #9237) in place of the setup welcome. -->
  <slot
    v-else-if="$slots.empty"
    name="empty"
  />

  <NoPluginCards v-else-if="type === EventTypes.Plugin" />

  <!-- «How to connect» opens the setup help of the section (#5941). -->
  <NoEventsYet
    v-else-if="hasSetupHelp(type)"
    :section-id="type"
    :section-title="PAGES_SETTINGS[type].sidebarTitle"
    v-bind="nothingYet"
  >
    <template #mark>
      <EventTile
        :type="type"
        size="l"
      />
    </template>
  </NoEventsYet>

  <StatusPanel
    v-else
    title="No events yet"
    text="They show up here by themselves, the moment your app sends one."
  />
</template>
