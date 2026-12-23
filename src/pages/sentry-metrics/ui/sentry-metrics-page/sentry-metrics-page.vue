<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { computed, nextTick } from 'vue'
import { SetupGuide } from '@/widgets/ui'
import { SegmentedControl, StatusPanel } from '@/shared/ui'
import { provideChartHover } from '@/shared/ui/time-chart'
import { useMetricsPage, type MetricsView } from '../../lib'
import { MetricPanel } from '../metric-panel'
import { MetricWall } from '../metric-wall'
import { MetricsToolbar } from '../metrics-toolbar'
import { MetricsValues } from '../metrics-values'

// Metrics of Sentry SDKs and OpenTelemetry as a wall of charts by service
// (#11756 variant A). A click opens one metric in the side panel.

useTitle('Sentry Metrics | Buggregator')

provideChartHover()
const {
  catalog, choices, query, search, setState, clearFilters,
  range, version, question, picked, paused, togglePause, read,
  shown, narrowed, openItem, openIndex, open, close, openNext, isWide
} = useMetricsPage()
const { items, state, error } = catalog

const VIEWS = [
  { value: 'charts' as const, label: 'Charts' },
  { value: 'values' as const, label: 'Values' }
]
const view = computed({
  get: () => query.value.view,
  set: (value: MetricsView) => setState({ view: value })
})

const services = computed(() => new Set(shown.value.map((m) => m.service)).size)
const metricsWord = (n: number) => (n === 1 ? 'metric' : 'metrics')

// Closed: the focus goes back to the metric's card.
const closePanel = async () => {
  const { metric } = query.value
  close()
  await nextTick()
  const cards = [...document.querySelectorAll<HTMLElement>('[data-metric]')]
  cards
    .find((card) => card.dataset.metric === metric)
    ?.querySelector('button')
    ?.focus({ preventScroll: true })
}
// Escape on the wall: the picked step first, then the panel.
const back = () => {
  if (picked.value) picked.value = null
  else closePanel()
}
</script>

<template>
  <div
    class="metrics-page"
    :class="{ 'metrics-page--beside': openItem && isWide }"
  >
    <div class="metrics-page__main">
      <MetricsToolbar
        v-if="state !== 'empty'"
        v-model:search="search"
        :items="items"
        :filters="query"
        :paused="paused"
        @change="setState"
        @toggle-pause="togglePause"
      />

      <div
        v-if="state === 'loading'"
        class="metrics-page__skeletons"
        role="status"
        aria-label="Loading metrics"
      >
        <div
          v-for="n in 8"
          :key="n"
          class="metrics-page__skeleton"
        />
      </div>
      <StatusPanel
        v-else-if="state === 'error'"
        tone="error"
        title="Could not load metrics"
        :text="error"
        action-label="Try again"
        @action="read(true)"
      />
      <SetupGuide
        v-else-if="state === 'empty'"
        class="metrics-page__guide"
        section-id="sentry-metrics"
        section-title="Metrics"
        kicker="Sentry · Metrics"
      />
      <StatusPanel
        v-else-if="state === 'quiet'"
        title="No metrics in this period"
        text="Earlier ones are stored. Pick a longer period to see them."
        data-test="metrics-quiet"
      />

      <template v-else>
        <div class="metrics-page__summary">
          <p aria-live="polite">
            <template v-if="narrowed">
              <strong>{{ shown.length }}</strong> of {{ items.length }}
              {{ metricsWord(items.length) }}
              <button
                type="button"
                class="metrics-page__link"
                @click="clearFilters"
              >
                Clear filters
              </button>
            </template>
            <template v-else>
              <strong>{{ items.length }}</strong> {{ metricsWord(items.length) }} from
              {{ services }} {{ services === 1 ? 'service' : 'services' }}
            </template>
          </p>
          <SegmentedControl
            v-model="view"
            :options="VIEWS"
            label="View"
            size="sm"
            test-prefix="metrics-view-"
          />
        </div>

        <MetricsValues
          v-if="view === 'values'"
          :filters="query"
          :version="version + question"
        />
        <StatusPanel
          v-else-if="!shown.length"
          title="No metrics match"
          text="No metric of this period fits the search and filters."
          action-label="Clear filters"
          data-test="metrics-no-match"
          @action="clearFilters"
        />
        <MetricWall
          v-else
          :items="shown"
          :choice-of="choices.choiceOf"
          :narrowed="narrowed"
          :selected-id="openItem?.id ?? ''"
          :picked="picked?.time ?? null"
          @open="open"
          @keydown.esc="openItem && back()"
          @pick="(id, time, step) => open(id, { time, step })"
        />
      </template>
    </div>

    <template v-if="openItem">
      <div
        v-if="!isWide"
        class="metrics-page__scrim"
        @click="closePanel"
      />
      <MetricPanel
        :key="String(isWide)"
        class="metrics-page__panel"
        :item="openItem"
        :choice="choices.choiceOf(openItem)"
        :range="range"
        :version="version"
        :question="question"
        :picked="picked"
        :modal="!isWide"
        :has-previous="openIndex > 0"
        :has-next="openIndex >= 0 && openIndex < shown.length - 1"
        @close="closePanel"
        @step="openNext"
        @choose="choices.setChoice(openItem, $event)"
        @pick="picked = $event"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metrics-page__main {
  @apply flex flex-col gap-2 min-w-0 px-3 pt-3 pb-6 md:px-4;
}

.metrics-page--beside {
  @apply grid items-start;
  grid-template-columns: minmax(0, 1fr) clamp(480px, 42vw, 580px);

  .metrics-page__panel {
    @apply sticky top-0;
    height: calc(100vh - var(--hdr-row, 3rem) - var(--hdr-bar, 0px));
  }
}

.metrics-page__summary {
  @apply flex flex-wrap items-center justify-between gap-2 min-h-8 text-xs;
  @apply text-gray-600 dark:text-gray-300;

  strong {
    @apply font-semibold text-gray-900 dark:text-gray-100;
  }
}

.metrics-page__link {
  @include m.link;
  @apply ml-1 px-1;
}

.metrics-page__skeletons {
  @apply grid gap-3 mt-12;
  grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
}

.metrics-page__skeleton {
  @apply rounded-md animate-pulse bg-gray-100 dark:bg-gray-800;
  height: 206px;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

.metrics-page__scrim {
  @apply fixed inset-0;
  z-index: var(--z-overlay);
  background: rgb(3 7 18 / 50%);
}

/* On a phone the guide has its own side padding: the page's comes off. */
@media (max-width: 639px) {
  .metrics-page__main .metrics-page__guide {
    width: calc(100% + 2 * 0.75rem);
    margin-inline: -0.75rem;
  }
}
</style>
