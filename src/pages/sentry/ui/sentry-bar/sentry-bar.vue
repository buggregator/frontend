<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useFeedFacets } from '@/widgets/ui/feed-bar'
import {
  SentryListViews,
  sentryBarFilters,
  setSentryFilters,
  useSentryFilters,
  type SentryTab
} from '@/entities/sentry'
import { useEventsStore } from '@/shared/stores'
import { PeriodSelect, SelectField } from '@/shared/ui'
import { FilterBar, type BarFilter, type BarPatch } from '@/shared/ui/fields/filter-bar'
import { useQueryFilters } from '@/shared/ui/fields/filter-bar/use-query-filters'

// The filter bar of a Sentry list: its view, its filters, the period. The
// exceptions timeline is the event feed, so it has the feed's fields too.
const props = defineProps<{ tab: SentryTab }>()

const state = useSentryFilters()
const { facets, setFacets, load } = useFeedFacets()
const isFeed = computed(() => props.tab === 'exceptions' && state.exceptionsView === 'timeline')

// ?service=: traces through one service, from a link of the service map (#6544).
const { values, setValues } = useQueryFilters(['service'])
const serviceFilters = computed<BarFilter[]>(() =>
  props.tab === 'traces' && values.value.service.length
    ? [{ id: 'service', label: 'Service', kind: 'select', value: values.value.service, options: [] }]
    : []
)

const filters = computed(() => [
  ...sentryBarFilters(props.tab),
  ...serviceFilters.value,
  ...(isFeed.value ? facets.value : [])
])
// A link has the feed's fields and the service; the level and the source are
// remembered by the browser.
const hasLink = computed(
  () => values.value.service.length > 0 || facets.value.some((f) => f.value.length + (f.not?.length ?? 0))
)

const GROUP_ORDERS = [
  { value: 'recent', label: 'Newest first' },
  { value: 'count', label: 'Most frequent first' }
]

const isFacet = (id: string) => facets.value.some((f) => f.id === id)
// Only the timeline can be searched: it is the event feed.
const { searchQuery } = storeToRefs(useEventsStore())
const search = computed({
  get: () => (isFeed.value ? searchQuery.value : undefined),
  set: (text) => (searchQuery.value = text ?? '')
})

const apply = ({ search: text, filters: changed }: BarPatch) => {
  if (text !== undefined && isFeed.value) searchQuery.value = text
  setSentryFilters(changed)
  if (changed.service && props.tab === 'traces') setValues({ service: changed.service.value })
  if (isFeed.value) {
    setFacets(Object.fromEntries(Object.entries(changed).filter(([id]) => isFacet(id))))
  }
}
</script>

<template>
  <FilterBar
    v-model:search="search"
    :label="tab"
    placeholder="Search exceptions"
    :filters="filters"
    :copy-link="hasLink"
    search-not-in-link
    @apply="apply"
    @load="isFeed && load()"
  >
    <template
      v-if="tab === 'traces' || tab === 'exceptions'"
      #view="{ icons }"
    >
      <SentryListViews
        :tab="tab"
        :icons="icons"
      />
      <SelectField
        v-if="tab === 'exceptions' && !isFeed"
        v-model="state.exceptionsSort"
        label="Sort"
        :options="GROUP_ORDERS"
        data-test="exceptions-sort"
      />
    </template>
    <template #end>
      <PeriodSelect />
    </template>
  </FilterBar>
</template>
