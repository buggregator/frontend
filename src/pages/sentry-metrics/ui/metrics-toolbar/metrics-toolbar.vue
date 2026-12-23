<script lang="ts" setup>
import { computed } from 'vue'
import { PauseButton, PeriodSelect, SearchBar, SegmentedControl } from '@/shared/ui'
import { FacetPicker } from '@/shared/ui/facet-picker'
import { METRIC_TYPE_LABELS, countBy, type MetricFilters, type MetricItem } from '../../lib'

// The page's filters, with the fields of the Logs page.
type Props = { items: MetricItem[]; filters: MetricFilters; paused: boolean }

const props = defineProps<Props>()
const emit = defineEmits<{ change: [patch: Partial<MetricFilters>]; togglePause: [] }>()
const search = defineModel<string>('search', { default: '' })

const total = (counts: Record<string, number>) =>
  Object.values(counts).reduce((sum, n) => sum + n, 0)

const typeOptions = computed(() => {
  const counts = countBy(props.items, props.filters, 'type')
  return [
    { value: '', label: 'All', count: total(counts) },
    ...Object.entries(METRIC_TYPE_LABELS).map(([value, label]) => ({
      value,
      label,
      count: counts[value] ?? 0
    }))
  ]
})
const type = computed({
  get: () => props.filters.type,
  set: (value) => emit('change', { type: value })
})

const sourceOptions = [
  { value: '', label: 'All' },
  { value: 'otel', label: 'OpenTelemetry' },
  { value: 'sentry', label: 'Sentry' }
]
const source = computed({
  get: () => props.filters.source,
  set: (value) => emit('change', { source: value })
})

const serviceOptions = computed(() =>
  Object.entries(countBy(props.items, props.filters, 'service'))
    .filter(([value]) => value)
    .map(([value, count]) => ({ value, count }))
)
// One at a time, as on the Logs page: a new pick replaces the old one.
const service = computed({
  get: () => (props.filters.service ? [props.filters.service] : []),
  set: (value: string[]) =>
    emit('change', { service: value.find((v) => v !== props.filters.service) ?? '' })
})
</script>

<template>
  <div
    class="metrics-toolbar"
    role="search"
    aria-label="Filter metrics"
  >
    <SearchBar
      v-model="search"
      class="metrics-toolbar__search"
      placeholder="Search metrics…"
      label="Search metrics"
    />
    <SegmentedControl
      v-model="type"
      class="metrics-toolbar__scroll"
      :options="typeOptions"
      label="Type"
      size="sm"
      test-prefix="metrics-type-"
    />
    <SegmentedControl
      v-model="source"
      class="metrics-toolbar__scroll"
      :options="sourceOptions"
      label="Source"
      size="sm"
      test-prefix="metrics-source-"
    />
    <div class="metrics-toolbar__controls">
      <FacetPicker
        v-model="service"
        label="Service"
        :options="serviceOptions"
      />
      <PeriodSelect />
      <PauseButton
        class="metrics-toolbar__pause"
        :disabled-pause="false"
        :is-paused="paused"
        :total-new-events-count="0"
        @toggle-update="emit('togglePause')"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.metrics-toolbar {
  @apply flex flex-wrap items-center gap-2 min-w-0;
}

.metrics-toolbar__search {
  flex: 1 1 14rem;
  @apply max-w-md;
}

.metrics-toolbar__scroll {
  @apply max-w-full overflow-x-auto;
  scrollbar-width: none;
}

.metrics-toolbar__controls {
  @apply flex flex-wrap items-center gap-2;
}

@media (max-width: 639px) {
  .metrics-toolbar__search {
    @apply max-w-none basis-full;
  }

  .metrics-toolbar__controls {
    @apply w-full;
  }

  .metrics-toolbar__pause {
    @apply ml-auto;
  }
}
</style>
