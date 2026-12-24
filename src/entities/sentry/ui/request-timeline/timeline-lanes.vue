<script lang="ts" setup>
import { computed } from 'vue'
import { formatMs, type RequestTimelineModel, type TimelineItem, type TimelineLaneRow } from '../../lib/request-timeline'

// The lanes: one row per kind, its count on the left, items placed by time.
// Pointer only: the list under it is the keyboard and screen reader path to
// the same items, so the chart stays out of the accessibility tree.

type Props = { timeline: RequestTimelineModel; selectedId: string | null }

const props = defineProps<Props>()
const emit = defineEmits<{ select: [item: TimelineItem] }>()

const pct = (ms: number) => `${(ms / props.timeline.totalMs) * 100}%`
const ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((f) => ({ left: `${f * 100}%`, text: formatMs(f * props.timeline.totalMs) })))

const title = (item: TimelineItem) => {
  if (item.kind === 'group') return `${item.label} ×${item.count}, ${formatMs(item.totalMs)}`
  if (item.kind === 'marker') return `${item.label}, at ${formatMs(item.startMs)}`
  return `${item.label}, ${formatMs(item.durationMs)}`
}

const ROW = 20
const place = (row: TimelineLaneRow, item: TimelineItem) => ({
  left: pct(item.startMs),
  width: pct(item.durationMs),
  top: `${(row.levels.get(item.id) ?? 0) * ROW + 2}px`
})
// «41 ms» of the queries; of the request it is the axis itself.
const spent = (row: TimelineLaneRow) =>
  row.lane !== 'request' && row.spentMs ? formatMs(row.spentMs) : ''
const hasNPlusOne = computed(() =>
  props.timeline.list.some((i) => i.kind === 'group' && i.nPlusOne)
)

const itemClass = (item: TimelineItem) => ({
  'tl-lanes__item--selected': item.id === props.selectedId,
  'tl-lanes__item--error': item.isError,
  'tl-lanes__item--warning': item.kind === 'marker' && item.marker.tone === 'warning',
  'tl-lanes__item--n1': item.kind === 'group' && !!item.nPlusOne
})
</script>

<template>
  <div
    class="tl-lanes"
    aria-hidden="true"
    data-test="timeline-lanes"
  >
    <div class="tl-lanes__row">
      <span />
      <div class="tl-lanes__axis">
        <span
          v-for="(tick, i) in ticks"
          :key="i"
          class="tl-lanes__tick"
          :class="{ 'tl-lanes__tick--end': i === ticks.length - 1 }"
          :style="{ left: tick.left }"
        >{{ tick.text }}</span>
      </div>
    </div>

    <div
      v-for="row in props.timeline.lanes"
      :key="row.lane"
      class="tl-lanes__row"
      :data-lane="row.lane"
    >
      <span class="tl-lanes__label">{{ row.label }}
        <span class="tl-lanes__count">{{ row.count }}{{ spent(row) && `, ${spent(row)}` }}</span></span>
      <div
        class="tl-lanes__track"
        :style="{ height: `${row.height * ROW}px` }"
      >
        <template
          v-for="item in row.items"
          :key="item.id"
        >
          <span
            v-if="item.kind === 'marker'"
            class="tl-lanes__item tl-lanes__marker"
            :class="itemClass(item)"
            :style="{ left: pct(item.startMs) }"
            :title="title(item)"
            @click="emit('select', item)"
          />
          <span
            v-else
            class="tl-lanes__item tl-lanes__bar"
            :class="itemClass(item)"
            :style="place(row, item)"
            :title="title(item)"
            @click="emit('select', item)"
          >{{ item.label }}<template v-if="item.kind === 'group'"> ×{{ item.count }}</template></span>
        </template>
      </div>
    </div>

    <p class="tl-lanes__legend">
      <span><i class="tl-lanes__key" /> worked</span>
      <span><i class="tl-lanes__key tl-lanes__item--error" /> failed</span>
      <span v-if="hasNPlusOne"><i class="tl-lanes__key tl-lanes__item--n1" /> the same query again and again</span>
      <span><i class="tl-lanes__key tl-lanes__key--marker" /> a moment</span>
    </p>
  </div>
</template>

<style lang="scss" scoped>
.tl-lanes {
  display: grid;
  gap: 4px;
  font-size: 12px;
}

.tl-lanes__row {
  display: grid;
  grid-template-columns: 124px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.tl-lanes__label {
  overflow: hidden;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tl-lanes__count {
  @apply font-mono;

  color: var(--text-3);
  font-size: 11.5px;
  font-weight: 400;
}

.tl-lanes__axis {
  @apply font-mono;

  position: relative;
  height: 18px;
  color: var(--text-3);
  font-size: 11px;
}

.tl-lanes__tick {
  position: absolute;
  white-space: nowrap;
  transform: translateX(-50%);

  &:first-child {
    transform: none;
  }
}

.tl-lanes__tick--end {
  transform: translateX(-100%);
}

.tl-lanes__track {
  position: relative;
}

.tl-lanes__item {
  position: absolute;
  cursor: pointer;
}

.tl-lanes__bar {
  @apply font-mono;

  min-width: 3px;
  height: 16px;
  overflow: hidden;
  padding-left: 5px;
  border-radius: 3px;
  background: rgb(var(--blue-600));
  color: #fff;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;

  &:hover {
    filter: brightness(1.1);
  }
}

.tl-lanes__marker {
  top: 5px;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border-radius: 2px;
  background: var(--text-3);
  transform: rotate(45deg);
}

.tl-lanes__marker.tl-lanes__item--error {
  background: var(--err);
}

.tl-lanes__marker.tl-lanes__item--warning {
  background: var(--warn);
}

.tl-lanes__item--error {
  background: var(--err-bg);
  box-shadow: inset 0 0 0 1.5px var(--err);
  color: var(--text);
}

.tl-lanes__item--n1 {
  background: var(--accent);
  color: var(--on-accent);
}

.tl-lanes__item--selected {
  z-index: 1;
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.tl-lanes__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  padding-top: 8px;
  color: var(--text-3);
}

.tl-lanes__key {
  display: inline-block;
  width: 12px;
  height: 8px;
  margin-right: 4px;
  border-radius: 2px;

  &:not([class*='tl-lanes__item--'], .tl-lanes__key--marker) {
    background: rgb(var(--blue-600));
  }
}

.tl-lanes__key--marker {
  width: 8px;
  background: var(--text-3);
  transform: rotate(45deg);
}
</style>
