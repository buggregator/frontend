<script lang="ts" setup>
import { useEventListener, useTitle } from '@vueuse/core'
import { computed, nextTick, watch } from 'vue'
import { SetupGuide } from '@/widgets/ui'
import { useSentryShown } from '@/entities/sentry'
import { usePageSide } from '@/shared/lib/shell'
import { isModalOpen, useListWalk } from '@/shared/lib/use-keyboard-nav'
import { PageSide, StatusPanel } from '@/shared/ui'
import { provideChartHover } from '@/shared/ui/time-chart'
import { useMetricsPage, type MetricsView } from '../../lib'
import { MetricNames } from '../metric-names'
import { MetricPanel } from '../metric-panel'
import { MetricWall } from '../metric-wall'
import { MetricsToolbar } from '../metrics-toolbar'
import { MetricsValues } from '../metrics-values'

// Metrics of Sentry SDKs and OpenTelemetry as a wall of charts by service
// (#11756 variant A). A click opens one metric in a window.

useTitle('Sentry Metrics | Buggregator')

provideChartHover()
const {
  catalog,
  choices,
  query,
  search,
  setState,
  clearFilters,
  range,
  version,
  question,
  picked,
  read,
  shown,
  narrowed,
  openItem,
  openIndex,
  open,
  close,
  openNext
} = useMetricsPage()
const { items, state, error } = catalog
// The names stand beside the wall only where the shell has a place for them.
const { isOn: hasNames } = usePageSide('list')
// There the opened metric takes the place of the wall, and J K go by the names.
useListWalk(
  computed(() => shown.value.map(({ id }) => id)),
  { isOn: hasNames, openId: computed(() => openItem.value?.id), open }
)

// The card that opened it is hidden with the wall, and a link focuses nothing:
// Esc closes the metric from the bare page too.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || !hasNames.value || !openItem.value) return
  if (document.activeElement === document.body && !isModalOpen()) close()
})

const view = computed({
  get: () => query.value.view,
  set: (value: MetricsView) => setState({ view: value })
})

// The tab in the header has the count; filtered: «3 of 24».
useSentryShown('metrics', () =>
  state.value === 'ready' && narrowed.value ? shown.value.length : undefined
)

// Closed, by the browser's Back too: the focus goes to the metric's card.
watch(openItem, async (now, before) => {
  if (now || !before) return
  await nextTick()
  // «All metrics» was pressed: it has the focus already.
  if (hasNames.value && document.activeElement !== document.body) return
  const cards = [...document.querySelectorAll<HTMLElement>('[data-metric]')]
  cards
    .find((card) => card.dataset.metric === before.id)
    ?.querySelector('button')
    // The wall was hidden and is at its top again: the card comes into sight.
    ?.focus({ preventScroll: !hasNames.value })
})
</script>

<template>
  <div>
    <MetricsToolbar
      v-if="state !== 'empty'"
      v-model:search="search"
      v-model:view="view"
      :items="items"
      :filters="query"
      @change="setState"
    />
    <PageSide v-if="hasNames && state === 'ready'">
      <MetricNames
        :items="shown"
        :selected-id="openItem?.id ?? ''"
        @open="open($event)"
        @all="close"
      />
    </PageSide>
    <div>
      <div
        v-show="!(hasNames && openItem)"
        class="metrics-page__main"
      >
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
          kicker="Metrics"
        />
        <StatusPanel
          v-else-if="state === 'quiet'"
          title="No metrics in this period"
          text="Earlier ones are stored. Pick a longer period to see them."
          data-test="metrics-quiet"
        />

        <template v-else>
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
            @pick="(id, time, step) => open(id, { time, step })"
          />
        </template>
      </div>

      <MetricPanel
        v-if="openItem"
        :item="openItem"
        :in-place="hasNames"
        :choice="choices.choiceOf(openItem)"
        :range="range"
        :version="version"
        :question="question"
        :picked="picked"
        :has-previous="openIndex > 0"
        :has-next="openIndex >= 0 && openIndex < shown.length - 1"
        @close="close"
        @step="openNext"
        @choose="choices.setChoice(openItem, $event)"
        @pick="picked = $event"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.metrics-page__main {
  @apply flex flex-col gap-2 min-w-0 px-3 pt-3 pb-6 md:px-4;
}

.metrics-page__skeletons {
  @apply grid gap-3;
  grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
}

.metrics-page__skeleton {
  @apply rounded-md animate-pulse bg-gray-100 dark:bg-gray-800;
  height: 206px;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

/* On a phone the guide has its own side padding: the page's comes off. */
@media (max-width: 639px) {
  .metrics-page__main .metrics-page__guide {
    width: calc(100% + 2 * 0.75rem);
    margin-inline: -0.75rem;
  }
}
</style>
