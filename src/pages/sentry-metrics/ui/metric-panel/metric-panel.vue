<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useDialogFocus } from '@/shared/lib/use-dialog-focus'
import { IconSvg } from '@/shared/ui'
import { stepText } from '@/shared/ui/time-chart'
import {
  useMetricValues,
  type ChartChoice,
  type MetricItem,
  type MetricRange
} from '../../lib'
import { MetricTypeTag } from '../metric-card'
import MetricChartDetails from './metric-chart-details.vue'
import MetricTraces from './metric-traces.vue'
import MetricValueTable from './metric-value-table.vue'

// One metric beside the wall, or over it on a small screen (`modal`): the
// large chart, then the traces and the single values of the picked step.
type Props = {
  item: MetricItem
  choice: ChartChoice
  range: MetricRange
  // Changes when new values came.
  version: number
  // Changes with the period or project.
  question: number
  picked: { time: number; step: number } | null
  modal: boolean
  hasPrevious: boolean
  hasNext: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  step: [by: 1 | -1]
  choose: [patch: Partial<ChartChoice>]
  pick: [picked: { time: number; step: number } | null]
}>()

const root = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)

// Escape: the picked step first, then the panel.
const back = () => (props.picked ? emit('pick', null) : emit('close'))
if (props.modal) useDialogFocus(root, back)
onMounted(() => title.value?.focus({ preventScroll: true }))

const {
  values, total, loading, error, traces, tracesTotal, tracesLoading, hasMore, load, loadMore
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
</script>

<template>
  <aside
    ref="root"
    class="metric-panel"
    :class="{ 'metric-panel--modal': modal }"
    :role="modal ? 'dialog' : undefined"
    :aria-modal="modal || undefined"
    :aria-label="item.name"
    data-test="metric-panel"
    @keydown.esc="!modal && ($event.stopPropagation(), back())"
  >
    <header class="metric-panel__head">
      <h2
        ref="title"
        class="metric-panel__name"
        tabindex="-1"
        :title="item.name"
      >
        {{ item.name }}
      </h2>
      <MetricTypeTag
        class="metric-panel__type"
        :type="item.type"
      />
      <span class="metric-panel__service">{{ item.service }}</span>
      <button
        type="button"
        class="metric-panel__button"
        aria-label="Previous metric"
        :disabled="!hasPrevious"
        @click="emit('step', -1)"
      >
        <IconSvg
          name="chevron-up"
          size="md"
        />
      </button>
      <button
        type="button"
        class="metric-panel__button"
        aria-label="Next metric"
        :disabled="!hasNext"
        @click="emit('step', 1)"
      >
        <IconSvg
          name="chevron-down"
          size="md"
        />
      </button>
      <button
        type="button"
        class="metric-panel__button"
        aria-label="Close"
        data-test="metric-panel-close"
        @click="emit('close')"
      >
        <IconSvg
          name="times"
          size="md"
        />
      </button>
    </header>

    <div class="metric-panel__body">
      <MetricChartDetails
        :item="item"
        :choice="choice"
        :picked="picked?.time ?? null"
        @choose="emit('choose', $event)"
        @pick="pickStep"
      />

      <div
        v-if="picked"
        class="metric-panel__picked"
        data-test="metric-picked"
      >
        <button
          type="button"
          class="metric-panel__button"
          aria-label="Earlier step"
          @click="movePicked(-1)"
        >
          <IconSvg
            name="arrow-left"
            size="sm"
          />
        </button>
        <span aria-live="polite">{{ pickedText }}</span>
        <button
          type="button"
          class="metric-panel__button"
          aria-label="Later step"
          :disabled="isNewest"
          @click="movePicked(1)"
        >
          <IconSvg
            name="arrow-right"
            size="sm"
          />
        </button>
        <button
          type="button"
          class="metric-panel__link"
          @click="emit('pick', null)"
        >
          Show the whole period
        </button>
      </div>

      <MetricTraces
        v-if="picked && (traces.length || tracesLoading)"
        :traces="traces"
        :total="tracesTotal"
        :loading="tracesLoading"
        :service="item.service"
      />

      <section>
        <h3 class="metric-panel__title">
          Values
          <small>newest first</small>
          <small
            v-if="total"
            class="metric-panel__total"
          >{{ total.toLocaleString('en-US') }} stored</small>
        </h3>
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
      </section>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-panel {
  @apply flex flex-col min-h-0 border-l;
  @apply bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700;
  @apply text-gray-800 dark:text-gray-100;
}

.metric-panel--modal {
  @apply fixed inset-y-0 right-0 w-full;
  z-index: var(--z-overlay);
  max-width: 580px;

  @media (max-width: 639px) {
    @apply max-w-none border-l-0;
  }
}

.metric-panel__head {
  @apply flex flex-none items-center gap-2 h-12 pl-4 pr-2.5 min-w-0;
  @apply border-b border-gray-200 dark:border-gray-700;
}

.metric-panel__name {
  @include m.name;
  @apply min-w-0 outline-none font-semibold;
  font-size: 15px;
}

// On a phone the name needs the room; the card names the type.
.metric-panel__type {
  @media (max-width: 639px) {
    display: none;
  }
}

.metric-panel__service {
  @apply mr-auto max-w-[6rem] truncate text-xs text-gray-600 dark:text-gray-400;
}

.metric-panel__button {
  @include m.focus;
  @apply flex flex-none items-center justify-center w-7 h-7 rounded;
  @apply text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700;
  @apply disabled:opacity-40 disabled:pointer-events-none;

  @media (max-width: 639px) {
    @apply w-11 h-11;
  }
}

.metric-panel__body {
  @apply flex-1 min-h-0 overflow-y-auto px-4 pt-3 pb-5;
}

.metric-panel__picked {
  @apply flex flex-wrap items-center gap-1 mt-3 text-xs font-medium;
}

.metric-panel__link {
  @include m.link;
  @apply px-1 disabled:opacity-50;
}

.metric-panel__title {
  @apply flex items-center gap-2 mt-4 mb-1 min-h-7 font-semibold;
  font-size: 13px;

  small {
    @apply text-xs font-normal text-gray-600 dark:text-gray-400;
  }
}

.metric-panel__total {
  @apply ml-auto;
}

.metric-panel__note {
  @apply py-3 text-xs text-gray-600 dark:text-gray-400;
}
</style>
