<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EventId } from '@/shared/types'
import { IconSvg, SegmentedControl, SkeletonLoader, StatusPanel } from '@/shared/ui'
import {
  formatCost,
  METRIC_LABELS,
  nextSort,
  openingMetric,
  type ProfileMetric,
  sortFunctions,
  type TopFunctionsSort,
  useProfiler,
  useProfileTraits
} from '../../lib'
import type { ProfilerTopFunctions } from '../../types'

type Props = {
  id: EventId
}

const props = defineProps<Props>()
const { getTopFunctions } = useProfiler()
// #421: only what the profile measured; the count named by what it counts.
const traits = useProfileTraits()

// frontend#429: open on the function's own cost in the first measured metric,
// or on the count of a counts-only profile (not on a wall time of zeros).
const opening = openingMetric(traits.value)
const metric = ref<string>(opening)
const sort = ref<TopFunctionsSort>({ key: opening === 'ct' ? 'ct' : `excl_${opening}`, order: 'desc' })

const metrics = computed(() =>
  (Object.keys(METRIC_LABELS) as ProfileMetric[])
    .filter((key) => traits.value.metrics.includes(key))
    .map((value) => ({ value: value as string, label: METRIC_LABELS[value] }))
)
// The same column in the other metric.
const pickMetric = (value: string) => {
  if (sort.value.key !== 'ct') sort.value = { ...sort.value, key: sort.value.key.replace(metric.value, value) }
  metric.value = value
}

const columns = computed(() => [
  { key: 'ct', label: traits.value.countLabel, hint: '' },
  ...(metric.value === 'ct'
    ? []
    : [
        { key: metric.value, label: 'With children', hint: 'The function and all it called' },
        { key: `excl_${metric.value}`, label: 'Own', hint: 'The function without what it called' }
      ])
])
const ariaSort = (key: string) =>
  sort.value.key !== key ? 'none' : sort.value.order === 'asc' ? 'ascending' : 'descending'

const data = ref<ProfilerTopFunctions>()
const isFailed = ref(false)

// The server returns the top rows by the metric, biggest first; `order` is for
// a server that can pick the lowest rows of the whole profile (#6695). Rows are
// sorted here too, so the order shown is right either way. Only the newest
// request lands: a fast double click must not show the older reply.
let requestSeq = 0
const load = async () => {
  const seq = ++requestSeq
  isFailed.value = false
  try {
    const reply = await getTopFunctions(props.id, { metric: sort.value.key, order: sort.value.order })
    if (seq !== requestSeq) return
    if (!Array.isArray(reply?.functions)) throw new Error('Unexpected answer from the server')
    data.value = reply
  } catch {
    if (seq === requestSeq) isFailed.value = true
  }
}
watch([() => props.id, sort], load, { immediate: true })

const rows = computed(() => {
  const list = sortFunctions(data.value?.functions ?? [], sort.value)
  const own = metric.value === 'ct' ? 'ct' : `excl_${metric.value}`
  const number = (row: object, key: string) => Number((row as Record<string, unknown>)[key]) || 0
  const most = Math.max(0, ...list.map((row) => number(row, own)))
  return list.map((row) => ({
    name: row.function,
    cells: columns.value.map(({ key }) => ({
      key,
      text: formatCost(key, number(row, key)),
      percent: key === 'ct' ? '' : `${number(row, `p_${key}`)}%`
    })),
    bar: most > 0 ? Math.max(0, number(row, own) / most) * 100 : 0,
    isMost: most > 0 && number(row, own) === most
  }))
})
</script>

<template>
  <div class="top-fn">
    <SegmentedControl
      class="top-fn__metrics"
      v-if="metrics.length > 1"
      :model-value="metric"
      :options="metrics"
      label="Metric"
      size="sm"
      test-prefix="top-fn-metric-"
      @update:model-value="pickMetric"
    />

    <StatusPanel
      v-if="isFailed"
      tone="error"
      title="Could not load the functions"
      action-label="Try again"
      @action="load"
    />
    <SkeletonLoader
      v-else-if="!data"
      variant="text"
    />
    <StatusPanel
      v-else-if="!rows.length"
      title="No functions in this profile"
    />
    <div
      v-else
      class="top-fn__card"
    >
      <table class="top-fn__table">
        <thead>
          <tr>
            <th
              scope="col"
              class="top-fn__th"
            >
              Function
            </th>
            <th
              v-for="col in columns"
              :key="col.key"
              scope="col"
              class="top-fn__th top-fn__th--number"
              :title="col.hint || undefined"
              :aria-sort="ariaSort(col.key)"
            >
              <button
                type="button"
                class="top-fn__sort"
                @click="sort = nextSort(sort, col.key)"
              >
                {{ col.label }}
                <IconSvg
                  :class="{ 'top-fn__arrow--off': sort.key !== col.key }"
                  :name="sort.key === col.key && sort.order === 'asc' ? 'arrow-up' : 'arrow-down'"
                  size="xs"
                />
              </button>
            </th>
            <td class="top-fn__bar-cell" />
          </tr>
        </thead>

        <tbody>
          <tr
            v-for="row in rows"
            :key="row.name"
            class="top-fn__row"
          >
            <td class="top-fn__td top-fn__td--name">
              {{ row.name }}
            </td>
            <td
              v-for="cell in row.cells"
              :key="cell.key"
              class="top-fn__td top-fn__td--number"
              :class="{ 'top-fn__td--sorted': cell.key === sort.key, 'top-fn__td--most': row.isMost && cell.key === sort.key }"
            >
              {{ cell.text }}<small v-if="cell.percent">{{ cell.percent }}</small>
            </td>
            <td class="top-fn__td top-fn__bar-cell">
              <span
                v-if="row.bar"
                class="top-fn__bar"
                :class="{ 'top-fn__bar--most': row.isMost }"
                :style="{ width: `max(2px, ${row.bar}%)` }"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped lang="scss">
.top-fn {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  justify-items: start;
  container: top-fn / inline-size;
}

.top-fn__card {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
}

.top-fn__table {
  width: 100%;
  font-size: 12.5px;
}

.top-fn__th {
  height: 32px;
  padding: 0 14px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
}

.top-fn__th--number {
  text-align: right;
}

.top-fn__sort {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: inherit;

  &:hover {
    color: var(--text);
  }
}

.top-fn__th:not([aria-sort='none']) .top-fn__sort {
  color: var(--text);
}

.top-fn__arrow--off {
  visibility: hidden;
}

.top-fn__row {
  border-top: 1px solid var(--edge);

  &:hover {
    background: var(--field);
  }
}

.top-fn__td {
  padding: 5px 14px;
  line-height: 1.5;
}

.top-fn__td--name {
  @apply font-mono;

  min-width: 180px;
  color: var(--text);
  overflow-wrap: anywhere;
}

.top-fn__td--number {
  @apply font-mono;

  color: var(--text-2);
  text-align: right;
  white-space: nowrap;

  small {
    display: inline-block;
    min-width: 58px;
    color: var(--text-3);
    font-size: 11.5px;
  }
}

.top-fn__td--sorted {
  color: var(--text);
}

.top-fn__td--most {
  color: var(--accent-text);
}

.top-fn__bar-cell {
  width: 20%;
  min-width: 100px;
}

.top-fn__bar {
  display: block;
  height: 6px;
  border-radius: 3px;
  background: rgb(var(--blue-500));
}

.top-fn__bar--most {
  background: var(--accent);
}

@container top-fn (max-width: 760px) {
  .top-fn__bar-cell {
    display: none;
  }

  .top-fn__th,
  .top-fn__td {
    padding-inline: 10px;
  }

  .top-fn__td--number small {
    display: none;
  }
}

// More metrics than a phone has room for: they scroll.
.top-fn__metrics {
  max-width: 100%;
  overflow-x: auto;
}
</style>
