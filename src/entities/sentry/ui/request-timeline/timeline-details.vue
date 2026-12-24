<script lang="ts" setup>
import { computed, defineAsyncComponent } from 'vue'
import { AppButton, IconSvg, SectionCard } from '@/shared/ui'
import { formatMs, LANE_LABEL, type TimelineItem } from '../../lib/request-timeline'

// The selected item: a span opens the waterfall's span details; a block of
// identical spans lists them; a log, mail or dump links to its own page.

const SpanDetails = defineAsyncComponent(() => import('../trace-waterfall/span-details.vue'))

type Props = { item: TimelineItem; traceId: string }

const props = defineProps<Props>()
const emit = defineEmits<{ select: [item: TimelineItem]; close: [] }>()

// A long block lists its first spans; the rest are the same query.
const SHOWN = 50
const groupSpans = computed(() => (props.item.kind === 'group' ? props.item.spans.slice(0, SHOWN) : []))

const openSpan = (index: number) => {
  if (props.item.kind !== 'group') return
  const span = props.item.spans[index]
  emit('select', {
    kind: 'span',
    id: span.span_id,
    lane: props.item.lane,
    startMs: span.start_offset_ms,
    durationMs: span.duration_ms,
    label: span.description || span.op,
    isError: span.is_error,
    span
  })
}
</script>

<template>
  <SpanDetails
    v-if="props.item.kind === 'span'"
    :key="props.item.id"
    :span="props.item.span"
    :trace-id="props.traceId"
    @close="emit('close')"
  />

  <SectionCard
    v-else
    class="tl-details"
    data-test="timeline-details"
  >
    <header class="tl-details__head">
      <p class="tl-details__kind">
        {{ LANE_LABEL[props.item.lane] }}, at {{ formatMs(props.item.startMs) }}
      </p>
      <AppButton
        icon="times"
        icon-only
        label="Close details"
        @click="emit('close')"
      />
    </header>
    <p
      class="tl-details__title"
      :class="{ 'tl-details__title--error': props.item.isError }"
    >
      {{ props.item.label }}
    </p>

    <template v-if="props.item.kind === 'group'">
      <p class="tl-details__line">
        Run {{ props.item.count }} times, {{ formatMs(props.item.totalMs) }} in total.
        <template v-if="props.item.nPlusOne?.origin">
          From <code>{{ props.item.nPlusOne.origin }}</code>.
        </template>
      </p>
      <ol class="tl-details__spans">
        <li
          v-for="(span, i) in groupSpans"
          :key="span.span_id"
        >
          <button
            type="button"
            class="tl-details__span"
            @click="openSpan(i)"
          >
            <span>{{ formatMs(span.start_offset_ms) }}</span>
            <span>{{ formatMs(span.duration_ms) }}</span>
          </button>
        </li>
      </ol>
      <p
        v-if="props.item.count > groupSpans.length"
        class="tl-details__line"
      >
        and {{ props.item.count - groupSpans.length }} more.
      </p>
    </template>

    <template v-else-if="props.item.kind === 'marker'">
      <p
        v-for="(line, i) in props.item.marker.details ?? []"
        :key="i"
        class="tl-details__line"
      >
        {{ line }}
      </p>
      <RouterLink
        v-if="props.item.marker.to"
        :to="props.item.marker.to as never"
        class="tl-details__link"
      >
        Open the event <IconSvg
          name="arrow-right"
          size="xs"
        />
      </RouterLink>
    </template>
  </SectionCard>
</template>

<style lang="scss" scoped>
.tl-details {
  font-size: 13px;

  p + p,
  &__spans {
    margin-top: 8px;
  }
}

.tl-details__head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.tl-details__kind {
  color: var(--text-3);
  font-size: 12px;
}

.tl-details__title {
  @apply font-mono;

  font-weight: 600;
  overflow-wrap: anywhere;
}

.tl-details__title--error {
  color: var(--err);
}

.tl-details__line {
  color: var(--text-2);
  overflow-wrap: anywhere;

  code {
    @apply font-mono;
  }
}

.tl-details__spans {
  max-height: 256px;
  overflow: auto;
  border: 1px solid var(--edge);
  border-radius: 6px;
}

.tl-details__span {
  @apply font-mono;

  display: flex;
  justify-content: space-between;
  width: 100%;
  padding: 4px 8px;
  font-size: 12px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.tl-details__link {
  display: inline-block;
  margin-top: 8px;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}
</style>
