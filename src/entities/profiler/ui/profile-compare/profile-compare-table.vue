<script lang="ts" setup>
import { computed, ref } from 'vue'
import { SegmentedControl } from '@/shared/ui'
import { formatChange, formatCost } from '../../lib/metric-format'
import { type DiffMetric, diffFunctions } from '../../lib/profile-diff'
import type { ProfilerComparison } from '../../types'

type Props = {
  comparison: ProfilerComparison
  // What the two profiles measured; the last one is the count.
  metrics: { value: DiffMetric; label: string }[]
}

const props = defineProps<Props>()
const metric = defineModel<DiffMetric>('metric', { required: true })

const countLabel = computed(() => props.metrics.find(({ value }) => value === 'ct')?.label ?? 'Calls')
const scope = ref<'changed' | 'all'>('changed')

const all = computed(() => {
  const { functions, base_totals: before, compare_totals: after } = props.comparison
  return diffFunctions(functions, metric.value, [before, after])
})
const changed = computed(() => all.value.filter((fn) => fn.isChanged))
const scopes = computed(() => [
  { value: 'changed' as const, label: 'Changed', count: changed.value.length },
  { value: 'all' as const, label: 'All', count: all.value.length }
])
// The server sends a part of a very big profile.
const missing = computed(() => Math.max(0, (props.comparison.total ?? 0) - all.value.length))
const rows = computed(() => (scope.value === 'all' ? all.value : changed.value))
// Half of the column is the biggest change.
const biggest = computed(() => Math.max(1, ...all.value.map((fn) => Math.abs(fn.delta))))
const widthOf = (delta: number) => `max(2px, ${(Math.abs(delta) / biggest.value) * 50}%)`
const toneOf = (fn: (typeof all.value)[number]) => (!fn.isChanged ? 'same' : fn.delta < 0 ? 'less' : 'more')
const count = (n: number) => formatCost('ct', n)
</script>

<template>
  <div class="compare-table">
    <div class="compare-table__tools">
      <SegmentedControl
        v-model="scope"
        :options="scopes"
        label="Functions"
        size="sm"
        test-prefix="compare-scope-"
      />
      <SegmentedControl
        v-if="metrics.length > 1"
        v-model="metric"
        :options="metrics"
        label="Metric"
        size="sm"
        test-prefix="compare-metric-"
      />
    </div>

    <p
      v-if="!rows.length"
      class="compare-table__none"
    >
      No function changed enough to be told from noise.
    </p>
    <div
      v-else
      class="compare-table__card"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">
              Function
            </th>
            <th scope="col">
              {{ metric === 'ct' ? `${countLabel} before` : metric === 'mu' ? 'Own memory before' : 'Own time before' }}
            </th>
            <th scope="col">
              After
            </th>
            <th scope="col">
              Difference
            </th>
            <td class="compare-table__bars" />
            <th
              v-if="metric !== 'ct'"
              scope="col"
            >
              {{ countLabel }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="fn in rows"
            :key="fn.name"
            data-test="compare-row"
          >
            <td class="compare-table__name">
              {{ fn.name }}
            </td>
            <td class="compare-table__quiet">
              {{ formatCost(metric, fn.before) }}
            </td>
            <td>{{ formatCost(metric, fn.after) }}</td>
            <td :class="`compare-table__${toneOf(fn)}`">
              {{ formatChange(metric, fn.delta) }}
            </td>
            <td class="compare-table__bars">
              <span class="compare-table__axis"><span
                v-if="fn.delta"
                class="compare-table__bar"
                :class="`compare-table__bar--${toneOf(fn)}`"
                :style="{ width: widthOf(fn.delta), [fn.delta < 0 ? 'right' : 'left']: '50%' }"
              /></span>
            </td>
            <td v-if="metric !== 'ct'">
              <template v-if="fn.calls[0] === fn.calls[1]">
                {{ count(fn.calls[0]) }}
              </template>
              <template v-else>
                <span class="compare-table__quiet">{{ count(fn.calls[0]) }} to</span> {{ count(fn.calls[1]) }}
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="compare-table__hint">
      Left of the middle: less, right: more. Functions with the same name are compared.
      <template v-if="missing">
        {{ all.length.toLocaleString('en') }} of {{ (all.length + missing).toLocaleString('en') }} functions are here, those whose time changed most.
      </template>
      <template v-else-if="all.length > changed.length">
        “All” also shows the {{ all.length - changed.length }} that did not change.
      </template>
    </p>
  </div>
</template>

<style lang="scss" scoped>
.compare-table__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.compare-table__card {
  overflow-x: auto;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
}

table {
  width: 100%;
  font-size: 12.5px;
}

th {
  height: 32px;
  padding: 0 14px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 400;
  text-align: right;
  white-space: nowrap;

  &:first-child {
    text-align: left;
  }
}

tbody tr {
  border-top: 1px solid var(--edge);

  &:hover {
    background: var(--field);
  }
}

tbody td {
  @apply font-mono;

  padding: 5px 14px;
  line-height: 1.5;
  text-align: right;
  white-space: nowrap;
}

tbody .compare-table__name {
  min-width: 180px;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}

.compare-table__quiet,
.compare-table__same {
  color: var(--text-2);
}

.compare-table__less {
  color: var(--ok);
}

.compare-table__more {
  color: var(--err);
}

.compare-table__bars {
  width: 26%;
  min-width: 110px;
}

.compare-table__axis {
  position: relative;
  display: block;
  height: 10px;
  background: linear-gradient(var(--line), var(--line)) center / 1px 100% no-repeat;
}

.compare-table__bar {
  position: absolute;
  top: 1px;
  height: 8px;
  border-radius: 2px;
  background: var(--text-3);
}

.compare-table__bar--less {
  background: var(--ok);
}

.compare-table__bar--more {
  background: var(--err);
}

.compare-table__hint,
.compare-table__none {
  margin-top: 8px;
  color: var(--text-2);
  font-size: 12.5px;
}

@container event-view (max-width: 700px) {
  .compare-table__bars {
    display: none;
  }

  th,
  tbody td {
    padding-inline: 10px;
  }
}
</style>
