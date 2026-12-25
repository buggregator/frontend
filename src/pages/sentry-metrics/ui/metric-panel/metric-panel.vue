<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { AppButton, AppDialog, Tabs, tabIdOf, type TabItem } from '@/shared/ui'
import { stepText } from '@/shared/ui/time-chart'
import {
  useMetricValues,
  type ChartChoice,
  type MetricItem,
  type MetricRange
} from '../../lib'
import { MetricTypeTag } from '../metric-card'
import MetricChartDetails from './metric-chart-details.vue'
import MetricNumbers from './metric-numbers.vue'
import MetricPlace from './metric-place.vue'
import MetricTraces from './metric-traces.vue'
import MetricValueTable from './metric-value-table.vue'

// One metric in a window over the wall, or in its place (`inPlace`): the large chart, then its numbers, the
// traces of the picked step and the single values.
type Props = {
  item: MetricItem
  choice: ChartChoice
  range: MetricRange
  // Changes when new values came.
  version: number
  // Changes with the period or project.
  question: number
  picked: { time: number; step: number } | null
  hasPrevious: boolean
  hasNext: boolean
  inPlace?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  step: [by: 1 | -1]
  choose: [patch: Partial<ChartChoice>]
  pick: [picked: { time: number; step: number } | null]
}>()

const box = ref<InstanceType<typeof AppDialog> | InstanceType<typeof MetricPlace> | null>(null)
const openWindow = () => {
  if (box.value && 'open' in box.value) box.value.open(undefined, '.app-dialog__head button')
}
onMounted(openWindow)
// The window got narrow or wide: the other box takes over.
watch(() => props.inPlace, openWindow, { flush: 'post' })

const {
  values, total, loading, error, traces, tracesTotal, tracesError, tracesLoading, hasMore, load, loadMore
} = useMetricValues()

const valuesRange = computed<MetricRange>(() =>
  props.picked
    ? { from: props.picked.time, to: props.picked.time + props.picked.step }
    : props.range
)
const read = (keep = false) =>
  load(props.item, valuesRange.value, { withTraces: !!props.picked, keep })
watch(
  [() => props.item.id, () => props.picked?.time, () => props.picked?.step, () => props.question],
  () => read(),
  { immediate: true }
)
watch(
  () => props.version,
  () => read(true)
)

const pickedText = computed(() =>
  props.picked ? stepText(props.picked.time, props.picked.step) : ''
)
const movePicked = (by: 1 | -1) => {
  if (!props.picked) return
  const { time, step } = props.picked
  emit('pick', { time: time + by * step, step })
}
const isNewest = computed(
  () => !!props.picked && props.picked.time + props.picked.step > Date.now() / 1000
)
const pickStep = (time: number, step: number) => {
  // The same step again: back to every value.
  emit('pick', props.picked?.time === time ? null : { time, step })
}

// ---- under the chart ------------------------------------------------------------
type Part = 'numbers' | 'traces' | 'values'
const part = ref<Part>('numbers')
const parts = computed<TabItem[]>(() => [
  { id: 'numbers', label: 'Numbers' },
  {
    id: 'traces',
    label: 'Traces at this time',
    ...(props.picked && tracesTotal.value !== null && { count: tracesTotal.value })
  },
  { id: 'values', label: 'Single values', ...(total.value && { count: total.value }) }
])
// A picked step has traces and values to look at; its number is on the chart.
watch(
  () => props.picked?.time,
  (time) => {
    if (time !== undefined && part.value === 'numbers') part.value = 'traces'
  },
  { immediate: true }
)
const tracesNote = computed(() => {
  if (tracesLoading.value && !traces.value.length) return ''
  if (!traces.value.length) return tracesError.value ? '' : 'No traces at this time.'
  const shown = traces.value.length
  const of = tracesTotal.value !== null && tracesTotal.value > shown ? `${shown} of ${tracesTotal.value} shown. ` : ''
  return `${of}Traces of ${props.item.service || 'any service'} at the same time, failed and slowest first. A metric does not say which request it came from.`
})
const PANEL = 'metric-part'
// The pressed time goes with its table: the focus moves to the tab that opened.
const pickNumber = async (time: number, step: number) => {
  pickStep(time, step)
  await nextTick()
  if (part.value !== 'numbers') {
    document
      .querySelector<HTMLElement>(`[data-test="metric-part-${part.value}"]`)
      ?.focus({ preventScroll: true })
  }
}
</script>

<template>
  <component
    :is="inPlace ? MetricPlace : AppDialog"
    ref="box"
    class="metric-panel"
    :title="item.name"
    v-bind="inPlace ? {} : { width: 'lg', light: true }"
    data-test="metric-panel"
    @closed="emit('close')"
  >
    <div class="metric-panel__about">
      <MetricTypeTag :type="item.type" />
      <span class="metric-panel__service">{{ item.service }}</span>
      <AppButton
        icon="chevron-up"
        icon-only
        label="Previous metric"
        :disabled="!hasPrevious"
        @click="emit('step', -1)"
      />
      <AppButton
        icon="chevron-down"
        icon-only
        label="Next metric"
        :disabled="!hasNext"
        @click="emit('step', 1)"
      />
    </div>

    <MetricChartDetails
      v-slot="{ data, suffix, failed, loading: chartLoading }"
      :item="item"
      :choice="choice"
      :picked="picked?.time ?? null"
      @choose="emit('choose', $event)"
      @pick="pickStep"
    >
      <div
        v-if="picked"
        class="metric-panel__picked"
        data-test="metric-picked"
      >
        <AppButton
          icon="arrow-left"
          icon-only
          label="Earlier step"
          @click="movePicked(-1)"
        />
        <span aria-live="polite">{{ pickedText }}</span>
        <AppButton
          icon="arrow-right"
          icon-only
          label="Later step"
          :disabled="isNewest"
          @click="movePicked(1)"
        />
        <button
          type="button"
          class="metric-panel__link"
          @click="emit('pick', null)"
        >
          Show the whole period
        </button>
      </div>

      <Tabs
        class="metric-panel__tabs"
        :model-value="part"
        :tabs="parts"
        label="Under the chart"
        :panel-id="PANEL"
        test-prefix="metric-part-"
        @update:model-value="part = $event as Part"
      />
      <div
        :id="PANEL"
        class="metric-panel__part"
        role="tabpanel"
        :aria-labelledby="tabIdOf(PANEL, part)"
      >
        <template v-if="part === 'numbers'">
          <MetricNumbers
            v-if="data"
            :data="data"
            :suffix="suffix"
            :picked="picked?.time ?? null"
            @pick="pickNumber"
          />
          <p
            v-else
            class="metric-panel__note"
          >
            {{ chartLoading ? 'Loading…' : failed ? 'The chart did not load, so its numbers are not known.' : 'No numbers in this period.' }}
          </p>
        </template>

        <template v-else-if="part === 'traces'">
          <MetricTraces
            v-if="picked && (traces.length || tracesLoading)"
            :traces="traces"
            :loading="tracesLoading"
          />
          <p class="metric-panel__note">
            <template v-if="!picked">
              Press a step on the chart, or its time in Numbers, to see the traces of these minutes.
            </template>
            <template v-else>
              <span
                v-if="tracesError"
                class="metric-panel__failed"
                role="alert"
              >Could not load {{ traces.length ? 'all traces' : 'the traces' }}. {{ tracesError }}</span>
              {{ tracesNote }}
            </template>
          </p>
        </template>

        <template v-else>
          <p
            v-if="error"
            class="metric-panel__note"
            role="alert"
          >
            Could not load the values. {{ error }}
            <button
              type="button"
              class="metric-panel__link"
              @click="read()"
            >
              Try again
            </button>
          </p>
          <MetricValueTable
            v-if="values.length"
            :item="item"
            :values="values"
          />
          <p
            v-else-if="!error"
            class="metric-panel__note"
          >
            {{ loading ? 'Loading…' : picked ? 'No values in this step.' : 'No values in this period.' }}
          </p>
          <button
            v-if="hasMore && values.length"
            type="button"
            class="metric-panel__link"
            :disabled="loading"
            @click="loadMore(item, valuesRange)"
          >
            {{ loading ? 'Loading…' : 'Show older values' }}
          </button>
        </template>
      </div>
    </MetricChartDetails>
  </component>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-panel {
  --dlg-w: 47.5rem;
}

.metric-panel__about {
  display: flex;
  gap: 8px;
  align-items: center;
}

.metric-panel__service {
  @apply mr-auto min-w-0 truncate;

  color: var(--text-2);
  font-size: 12.5px;
}

.metric-panel__picked {
  @apply flex flex-wrap items-center gap-1 mt-3 text-xs font-medium;
}

.metric-panel__link {
  @include m.link;
  @apply px-1 disabled:opacity-50;
}

.metric-panel__tabs {
  margin-top: 14px;
}

.metric-panel__part {
  max-height: 320px;
  margin-top: 8px;
  padding: 0 10px;
  overflow: auto;
  border: 1px solid var(--edge);
  border-radius: 6px;
}

.metric-panel__failed {
  color: var(--err);
}

.metric-panel__note {
  @apply py-3 text-xs;

  color: var(--text-2);
}
</style>
