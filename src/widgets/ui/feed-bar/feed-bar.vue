<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { useEventsRequests, type FacetCounts } from '@/shared/lib/io'
import { useEventsStore } from '@/shared/stores'
import type { PageEventTypes } from '@/shared/types'
import { PauseButton, PeriodSelect, type ListStatus } from '@/shared/ui'
import {
  FilterBar,
  type BarFilter,
  type BarPatch,
  type FilterState
} from '@/shared/ui/fields/filter-bar'
import { useFeedPause } from '../page-header/use-feed-pause'
import { facetFilters, withFacets } from './feed-facets'

// The filter bar of a feed (All events and the pages of one type): search,
// period and Listening, then the page's own filters (`own`: the type, the
// SMTP status) and the fields the server counts. They live in the events
// store, which mirrors them in the page address.
const props = withDefaults(defineProps<{ type: PageEventTypes; own?: BarFilter[] }>(), {
  own: () => []
})
// A page's own filters go back to it, before the store's: both are written
// into the address, one after the other.
const emit = defineEmits<{
  own: [changed: Record<string, FilterState>, written: (done: Promise<unknown>) => void]
}>()

const store = useEventsStore()
const { filters, searchQuery } = storeToRefs(store)
const pause = useFeedPause(() => props.type)

// Asked when a list opens (about a second on 100k events), not on every
// event. The last counts stay while the new ones come.
const { getFacets } = useEventsRequests()
const counts = ref<FacetCounts>({})
const status = ref<ListStatus>('ready')
let seq = 0
const load = async () => {
  const mine = ++seq
  status.value = Object.keys(counts.value).length ? 'ready' : 'loading'
  try {
    const data = await getFacets()
    if (mine !== seq) return
    counts.value = data
    status.value = 'ready'
  } catch {
    if (mine === seq) status.value = 'error'
  }
}

const isOwn = (id: string) => props.own.some((f) => f.id === id)
const barFilters = computed(() => [
  ...props.own,
  ...facetFilters(filters.value, counts.value, status.value)
])

const apply = async (patch: BarPatch) => {
  if (patch.search !== undefined) searchQuery.value = patch.search
  const changed = Object.entries(patch.filters)
  const own = changed.filter(([id]) => isOwn(id))
  const facets = changed.filter(([id]) => !isOwn(id))
  let written: Promise<unknown> | undefined
  if (own.length) emit('own', Object.fromEntries(own), (done) => (written = done))
  if (written) await written
  if (!facets.length) return
  store.setFilters(withFacets(filters.value, Object.fromEntries(facets)))
}
</script>

<template>
  <div class="feed-bar">
    <FilterBar
      v-model:search="searchQuery"
      label="events"
      placeholder="Search events"
      :filters="barFilters"
      copy-link
      search-not-in-link
      @apply="apply"
      @load="(id) => !isOwn(id) && load()"
    >
      <template #lead>
        <slot name="lead" />
      </template>
      <template #end>
        <PeriodSelect />
        <PauseButton
          :disabled-pause="pause.shownCount.value === 0"
          :is-paused="pause.isPaused.value"
          :total-new-events-count="pause.hiddenCount.value"
          @toggle-update="pause.toggle"
        />
      </template>
    </FilterBar>
  </div>
</template>

<style lang="scss" scoped>
.feed-bar {
  @apply flex-none px-3 py-3 md:px-4 bg-white dark:bg-gray-800;
  @apply border-b border-gray-200 dark:border-gray-700;
}
</style>
