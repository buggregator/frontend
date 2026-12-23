<script lang="ts" setup>
import { computed } from 'vue'
import { PeriodSelect, SegmentedControl } from '@/shared/ui'
import { FilterBar, type BarFilter, type BarPatch } from '@/shared/ui/fields/filter-bar'
import { METRIC_TYPE_LABELS, countBy, type MetricFilters, type MetricItem, type MetricsView } from '../../lib'

// The filter bar of the metrics page.
type Props = { items: MetricItem[]; filters: MetricFilters }

const props = defineProps<Props>()
const emit = defineEmits<{ change: [patch: Partial<MetricFilters>] }>()
const search = defineModel<string>('search', { default: '' })
const view = defineModel<MetricsView>('view', { required: true })

const VIEWS = [
  { value: 'charts' as const, label: 'Charts', icon: 'view-graph' },
  { value: 'values' as const, label: 'Values', icon: 'view-list' }
]

const listOf = (value: string) => (value ? [value] : [])
const barFilters = computed<BarFilter[]>(() => {
  const types = countBy(props.items, props.filters, 'type')
  return [
    {
      id: 'source',
      label: 'Source',
      kind: 'source',
      value: listOf(props.filters.source),
      options: [
        { value: 'otel', label: 'OpenTelemetry' },
        { value: 'sentry', label: 'Sentry' }
      ],
      testPrefix: 'metrics-source-'
    },
    {
      id: 'type',
      label: 'Type',
      kind: 'source',
      value: listOf(props.filters.type),
      allCount: Object.values(types).reduce((sum, n) => sum + n, 0),
      options: Object.entries(METRIC_TYPE_LABELS).map(([value, label]) => ({
        value,
        label,
        count: types[value] ?? 0
      })),
      testPrefix: 'metrics-type-'
    },
    // One at a time, as on the Logs page: a new pick replaces the old one.
    {
      id: 'service',
      label: 'Service',
      kind: 'multi',
      single: true,
      value: listOf(props.filters.service),
      options: Object.entries(countBy(props.items, props.filters, 'service'))
        .filter(([value]) => value)
        .map(([value, count]) => ({ value, count }))
    }
  ]
})

const apply = (patch: BarPatch) => {
  if (patch.search !== undefined) search.value = patch.search
  emit('change', {
    ...(patch.search !== undefined && { q: patch.search.trim() }),
    ...Object.fromEntries(Object.entries(patch.filters).map(([id, s]) => [id, s.value[0] ?? '']))
  })
}
</script>

<template>
  <FilterBar
    v-model:search="search"
    label="metrics"
    placeholder="Search metrics"
    :filters="barFilters"
    copy-link
    @apply="apply"
  >
    <template #view="{ icons }">
      <SegmentedControl
        v-model="view"
        :options="VIEWS"
        :icon-only="icons"
        label="View"
        size="sm"
        test-prefix="metrics-view-"
      />
    </template>
    <template #end>
      <PeriodSelect />
    </template>
  </FilterBar>
</template>
