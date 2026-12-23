<script lang="ts" setup>
import { useIntersectionObserver } from '@vueuse/core'
import { computed, ref } from 'vue'
import { ChartLegend, TimeChart } from '@/shared/ui/time-chart'
import {
  headline,
  isEmptyChart,
  toChartData,
  useChartViewer,
  type ChartChoice,
  type MetricItem
} from '../../lib'
import MetricTypeTag from './metric-type-tag.vue'

// One metric of the wall: its name, the latest number and a small chart. The
// chart is asked for when the card comes near the screen.
type Props = {
  item: MetricItem
  choice: ChartChoice
  selected?: boolean
  // Start of the step picked on this metric's chart.
  picked?: number | null
}

const props = withDefaults(defineProps<Props>(), { picked: null })
const emit = defineEmits<{ open: []; pick: [time: number, step: number] }>()

const root = ref<HTMLElement | null>(null)
const seen = ref(typeof IntersectionObserver === 'undefined')
useIntersectionObserver(root, ([entry]) => (seen.value = entry.isIntersecting), {
  rootMargin: '200px'
})

const { entry, domain, retry } = useChartViewer(
  () => props.item,
  () => props.choice.split,
  () => seen.value
)

const chart = computed(() => entry.value?.chart ?? null)
const data = computed(() =>
  chart.value ? toChartData(props.item, chart.value, props.choice) : null
)
const isEmpty = computed(() => !data.value || isEmptyChart(data.value))
const latest = computed(() => (chart.value ? headline(props.item, chart.value) : null))
const suffix = computed(() => (props.choice.show === 'rate' ? '/s' : ''))
// A chart that could not be refreshed stays; one that never came says so.
const failed = computed(() => !!entry.value?.error && (!chart.value || entry.value.stale))
const isWaiting = computed(() => !entry.value || (entry.value.loading && !chart.value))

const emptyText = computed(() =>
  props.item.type === 'counter' && props.item.points > 0
    ? { title: 'Waiting for the second value', text: 'The chart starts with it' }
    : { title: 'No values in this period', text: '' }
)
</script>

<template>
  <article
    ref="root"
    class="metric-card"
    :class="{ 'metric-card--selected': selected, 'metric-card--stale': entry?.stale && !failed }"
    :aria-busy="entry?.loading || undefined"
    :data-metric="item.id"
    data-test="metric-card"
  >
    <header class="metric-card__head">
      <h3 class="metric-card__title">
        <button
          type="button"
          class="metric-card__name"
          :title="item.name"
          :aria-expanded="selected"
          @click="emit('open')"
        >
          {{ item.name }}
        </button>
      </h3>
      <MetricTypeTag :type="item.type" />
    </header>

    <div
      v-if="isWaiting"
      class="metric-card__skeleton"
      data-test="metric-card-loading"
    />
    <div
      v-else-if="failed"
      class="metric-card__note"
      role="alert"
    >
      <strong>Could not load this chart</strong>
      <span>{{ entry?.error }}</span>
      <button
        type="button"
        class="metric-card__link"
        @click="retry"
      >
        Try again
      </button>
    </div>
    <div
      v-else-if="isEmpty || !data"
      class="metric-card__note"
    >
      <strong>{{ emptyText.title }}</strong>
      <span>{{ emptyText.text }}</span>
    </div>

    <template v-else>
      <p class="metric-card__latest">
        <strong>{{ latest?.value }}</strong>
        <span class="metric-card__caption">{{ latest?.caption }}</span>
      </p>
      <TimeChart
        :data="data"
        :domain="domain"
        :label="item.name"
        :picked="picked"
        :suffix="suffix"
        hint="Click to see its values"
        @pick="emit('pick', $event, data.step)"
      />
      <ChartLegend
        v-if="data.series.length > 1"
        class="metric-card__legend"
        :series="data.series"
        :kind="data.kind"
      />
    </template>
  </article>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-card {
  @apply flex flex-col min-w-0 px-3 pt-2.5 pb-2 rounded-md border;
  @apply bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700;
  min-height: 206px;

  &:hover {
    @apply border-gray-300 dark:border-gray-600;
  }
}

.metric-card--selected,
.metric-card--selected:hover {
  @apply border-blue-600 dark:border-blue-400 ring-1 ring-blue-600 dark:ring-blue-400;
}

.metric-card--stale > :not(.metric-card__head) {
  opacity: 0.5;
}

.metric-card__head {
  @apply flex items-center gap-2 min-w-0;
}

.metric-card__title {
  @apply flex flex-1 min-w-0;
}

.metric-card__name {
  @include m.name;
  @include m.focus;
  @apply text-left rounded-sm hover:underline hover:text-blue-700 dark:hover:text-blue-300;
  font-size: 13px;

  @media (max-width: 639px) {
    min-height: 32px;
  }
}

.metric-card__latest {
  @apply flex items-baseline gap-1.5 mt-0.5 mb-1 text-xs whitespace-nowrap overflow-hidden;
  @apply text-gray-600 dark:text-gray-400;

  strong {
    @apply text-lg font-semibold leading-[26px] text-gray-900 dark:text-gray-100;
  }
}

.metric-card__caption {
  @apply truncate;
}

.metric-card__legend {
  @apply mt-1;
}

.metric-card__note {
  @apply flex flex-1 flex-col items-center justify-center gap-0.5 text-center text-xs;
  @apply text-gray-600 dark:text-gray-400;

  strong {
    @apply font-semibold text-gray-900 dark:text-gray-100;
  }
}

.metric-card__link {
  @include m.link;
  @apply mt-1 px-1;
}

.metric-card__skeleton {
  @apply flex-1 mt-2 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}
</style>
