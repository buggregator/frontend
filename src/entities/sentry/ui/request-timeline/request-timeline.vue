<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue'
import { SectionCard } from '@/shared/ui'
import { buildRequestTimeline, timelineSummary, type TimelineItem, type TimelineMarker } from '../../lib/request-timeline'
import type { SentryTraceDetail } from '../../types'
import TimelineDetails from './timeline-details.vue'
import TimelineLanes from './timeline-lanes.vue'
import TimelineList from './timeline-list.vue'
import TraceNPlusOne from './trace-n-plus-one.vue'

// One request on one time scale (#6715): the N+1 note, a lane per kind, the
// same items as a list by time, the selected one on the right. Phone: the list
// with a line of counts in place of the lanes, which need width.

type Props = {
  detail: SentryTraceDetail
  // Events of other modules with this trace id (logs, mails, HTTP dumps).
  markers?: TimelineMarker[]
  // Why those events are missing, when they could not load.
  markersError?: string
}

const props = withDefaults(defineProps<Props>(), { markers: () => [], markersError: '' })

const timeline = computed(() => buildRequestTimeline(props.detail, props.markers))
const summary = computed(() => timelineSummary(timeline.value))
const selected = ref<TimelineItem | null>(null)
const list = ref<InstanceType<typeof TimelineList> | null>(null)

// On a narrow page the item opens over the list, maybe out of sight.
const aside = ref<HTMLElement | null>(null)
const main = ref<HTMLElement | null>(null)
const isOverList = () => (aside.value?.offsetTop ?? 0) < (main.value?.offsetTop ?? 0)
const showAside = () => aside.value?.scrollIntoView?.({ block: isOverList() ? 'start' : 'nearest' })

const select = async (item: TimelineItem) => {
  // A second press on what is open closes it.
  if (selected.value?.id === item.id) return close()
  selected.value = item
  await nextTick()
  showAside()
}

// A span out of a block has no row of its own: the row of its block.
const groupOf = (spanId: string) =>
  timeline.value.list.find((i) => i.kind === 'group' && i.spans.some((s) => s.span_id === spanId))

// From the N+1 hint: open its block and bring it into view; beside the list its
// row takes the focus, over the list the block itself.
const selectGroup = async (spanId: string) => {
  const item = groupOf(spanId)
  if (!item) return
  selected.value = item
  await nextTick()
  if (!isOverList()) return list.value?.focusRow(item.id)
  aside.value?.focus({ preventScroll: true })
  showAside()
}

const close = async () => {
  const id = selected.value?.id
  selected.value = null
  await nextTick()
  if (id) list.value?.focusRow(groupOf(id)?.id ?? id)
}
</script>

<template>
  <div
    class="request-timeline"
    data-test="request-timeline"
  >
    <TraceNPlusOne
      v-for="n in props.detail.n_plus_one ?? []"
      :key="n.span_ids[0] ?? n.query"
      :n-plus-one="n"
      @select="selectGroup"
    />

    <div
      class="request-timeline__body"
      :class="{ 'request-timeline__body--open': selected }"
    >
      <div
        ref="main"
        class="request-timeline__main"
      >
        <ul
          v-if="summary.length"
          class="request-timeline__summary"
          aria-label="What the request did"
        >
          <li
            v-for="part in summary"
            :key="part.lane"
            :class="{ 'request-timeline__failed': part.tone === 'error' }"
          >
            {{ part.text }}
          </li>
        </ul>

        <SectionCard class="request-timeline__lanes">
          <TimelineLanes
            :timeline="timeline"
            :selected-id="selected?.id ?? null"
            @select="select"
          />
        </SectionCard>
        <p
          v-if="props.markersError"
          class="request-timeline__hint request-timeline__failed"
          role="alert"
        >
          Logs, mails and HTTP dumps of this request could not load: {{ props.markersError }}
        </p>
        <SectionCard flush>
          <TimelineList
            ref="list"
            :items="timeline.list"
            :selected-id="selected?.id ?? null"
            @select="select"
          />
        </SectionCard>
        <p class="request-timeline__hint">
          Queries, cache, calls and the request come from its spans. Logs, mails and HTTP dumps
          stand here when they carry the same <code>trace_id</code>.
        </p>
      </div>

      <aside
        v-if="selected"
        ref="aside"
        class="request-timeline__aside"
        tabindex="-1"
        aria-label="Selected item"
      >
        <TimelineDetails
          :item="selected"
          :trace-id="props.detail.trace_id"
          @select="select"
          @close="close"
        />
      </aside>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.request-timeline {
  display: grid;
  gap: 12px;
  max-width: 1400px;
  container-type: inline-size;
}

.request-timeline__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.request-timeline__main {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.request-timeline__summary {
  display: none;
  flex-wrap: wrap;
  gap: 2px 14px;
  color: var(--text-2);
  font-size: 12.5px;
}

.request-timeline__hint {
  color: var(--text-3);
  font-size: 12px;

  code {
    @apply font-mono;
  }
}

.request-timeline .request-timeline__failed {
  color: var(--err);
}

.request-timeline__aside:focus-visible {
  border-radius: var(--card-r);
  outline: 2px solid var(--focus);
  outline-offset: 1px;
}

// The selected item beside the list, in sight while the list scrolls.
@container (min-width: 900px) {
  .request-timeline__body--open {
    grid-template-columns: minmax(0, 1fr) 360px;
  }

  .request-timeline__aside {
    position: sticky;
    top: 0;
  }
}

// Narrow: the item opens over the list, it would be far under it otherwise.
@container (max-width: 899px) {
  .request-timeline__aside {
    order: -1;
  }
}

@container (max-width: 640px) {
  .request-timeline__summary {
    display: flex;
  }

  .request-timeline__lanes {
    display: none;
  }
}
</style>
