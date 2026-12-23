<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { PeriodSelect } from '@/shared/ui'
import {
  FilterBar,
  type BarFilter,
  type BarPatch,
  type FilterState
} from '@/shared/ui/fields/filter-bar'
import { useFeedFacets } from './use-feed-facets'

// The filter bar of a feed (All events and the pages of one type): search,
// the page's own filters (`own`: the type, the
// SMTP status), the fields the server counts, the period.
const props = withDefaults(defineProps<{ own?: BarFilter[] }>(), {
  own: () => []
})
// A page's own filters go back to it, before the store's: both are written
// into the address, one after the other.
const emit = defineEmits<{
  own: [changed: Record<string, FilterState>, written: (done: Promise<unknown>) => void]
}>()

const { searchQuery } = storeToRefs(useEventsStore())
const { facets, setFacets, load } = useFeedFacets()

const isOwn = (id: string) => props.own.some((f) => f.id === id)
const barFilters = computed(() => [...props.own, ...facets.value])

const apply = async (patch: BarPatch) => {
  if (patch.search !== undefined) searchQuery.value = patch.search
  const changed = Object.entries(patch.filters)
  const own = changed.filter(([id]) => isOwn(id))
  let written: Promise<unknown> | undefined
  if (own.length) emit('own', Object.fromEntries(own), (done) => (written = done))
  if (written) await written
  setFacets(Object.fromEntries(changed.filter(([id]) => !isOwn(id))))
}
</script>

<template>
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
    <template #end>
      <PeriodSelect />
    </template>
  </FilterBar>
</template>
