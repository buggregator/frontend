<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName, type NormalizedEvent } from '@/shared/types'
import { EventTabs, type TabItem } from '@/shared/ui'
import { profileNote, profileTraits, provideProfileTraits } from '../../lib/profile-traits'
import type { Profiler } from '../../types'
import { CallGraph } from '../call-graph'
import { FlameGraph } from '../flame-graph'
import { TopFunctions } from '../top-functions'

type Props = {
  event: NormalizedEvent<Profiler>
}

const props = defineProps<Props>()

// #421: what the profile measures and where it came from; its views show
// only what was measured.
const traits = computed(() => profileTraits(props.event.payload))
provideProfileTraits(traits)
const note = computed(() => profileNote(traits.value, props.event.payload))
const traceId = computed(() => props.event.payload.trace_id)

// Only the open view is mounted: each draws a large graph.
const tabs: TabItem[] = [
  { id: 'call-graph', label: 'Call graph' },
  { id: 'flamechart', label: 'Flamechart' },
  { id: 'top-functions', label: 'Top functions' }
]
</script>

<template>
  <div class="profiler-page">
    <div class="profiler-page__main">
      <div
        ref="info"
        class="profiler-page__stat"
      >
        <p
          v-if="note || traceId"
          class="profiler-page__sampled"
          data-test="profile-note"
        >
          <span v-if="note">
            <strong>{{ note.lead }}</strong><template
              v-for="detail in note.details"
              :key="detail"
            > · {{ detail }}</template>
          </span>
          <RouterLink
            v-if="traceId"
            :to="{ name: RouteName.SentryTraceDetail, params: { traceId } }"
            class="profiler-page__sampled-link"
          >
            Open trace
          </RouterLink>
        </p>

        <section class="profiler-page__stat-tabs">
          <EventTabs
            v-slot="{ tab }"
            :tabs="tabs"
            class="profiler-page__panel"
          >
            <CallGraph
              v-if="tab === 'call-graph'"
              :id="event.id"
              :payload="event.payload"
            />

            <FlameGraph
              v-else-if="tab === 'flamechart'"
              :id="event.id"
              :payload="event.payload"
            />

            <TopFunctions
              v-else-if="tab === 'top-functions'"
              :id="event.id"
              :payload="event.payload"
            />
          </EventTabs>
        </section>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.profiler-page {
  @apply relative h-full overflow-hidden;
}

.profiler-page__main {
  @apply flex flex-col h-full;
}

.profiler-page__stat {
  @apply w-full flex flex-col h-full overflow-hidden;
}

.profiler-page__sampled {
  @apply flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-xs border-b;
  @apply bg-violet-50 border-violet-200 text-violet-900;
  @apply dark:bg-violet-950/40 dark:border-violet-900 dark:text-violet-200;
}

.profiler-page__sampled-link {
  @apply font-semibold underline underline-offset-2 hover:no-underline;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 rounded-sm;
}

.profiler-page__stat-tabs {
  @apply bg-gray-50 dark:bg-gray-900 dark:text-gray-300 flex-1 flex flex-col overflow-hidden;
}

/* The panel is a flex child: without min-h-0 it grows to its content (a long
   Top functions table) and the parent clips it, so nothing scrolls. Bounded
   here, the view's own content scrolls (server#428). */
.profiler-page__panel {
  @apply flex-1 min-h-0 overflow-hidden;
}
</style>
