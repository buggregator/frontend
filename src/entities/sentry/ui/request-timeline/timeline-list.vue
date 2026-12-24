<script lang="ts" setup>
import { ref } from 'vue'
import { formatMs, LANE_KIND, type TimelineItem } from '../../lib/request-timeline'

// Every item by time: under the lanes on a computer, the whole view on a
// phone. Each row is a button: the keyboard path to the details.

type Props = { items: TimelineItem[]; selectedId: string | null }

const props = defineProps<Props>()
const emit = defineEmits<{ select: [item: TimelineItem] }>()

const rows = ref<Record<string, HTMLElement>>({})
const focusRow = (id: string) => {
  const row = rows.value[id]
  row?.focus()
  row?.scrollIntoView?.({ block: 'nearest' })
}
defineExpose({ focusRow })

const duration = (item: TimelineItem) => {
  if (item.kind === 'marker') return ''
  return formatMs(item.kind === 'group' ? item.totalMs : item.durationMs)
}
</script>

<template>
  <ol
    class="tl-list"
    aria-label="Everything the request did, by time"
    data-test="timeline-list"
  >
    <li
      v-for="item in props.items"
      :key="item.id"
    >
      <button
        :ref="(el) => { if (el) rows[item.id] = el as HTMLElement }"
        type="button"
        class="tl-list__row"
        :class="{ 'tl-list__row--selected': item.id === props.selectedId, 'tl-list__row--error': item.isError }"
        :aria-pressed="item.id === props.selectedId"
        :data-test="`timeline-row-${item.lane}`"
        @click="emit('select', item)"
      >
        <span class="tl-list__at">{{ formatMs(item.startMs) }}</span>
        <span class="tl-list__kind">
          {{ LANE_KIND[item.lane] }}<b v-if="item.kind === 'group'"> ×{{ item.count }}</b>
        </span>
        <span class="tl-list__label"><span
          v-if="item.isError"
          class="sr-only"
        >failed: </span>{{ item.label }}</span>
        <span class="tl-list__dur">{{ duration(item) }}</span>
      </button>
    </li>
  </ol>
</template>

<style lang="scss" scoped>
.tl-list li + li {
  border-top: 1px solid var(--edge);
}

.tl-list__row {
  @apply font-mono;

  display: grid;
  grid-template-columns: 64px 84px minmax(0, 1fr) auto;
  gap: 0 12px;
  width: 100%;
  padding: 5px 14px;
  font-size: 12.5px;
  line-height: 20px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.tl-list__row--selected,
.tl-list__row--selected:hover {
  background: var(--chosen);
}

.tl-list__at,
.tl-list__kind {
  color: var(--text-3);
  white-space: nowrap;
}

.tl-list__at,
.tl-list__dur {
  text-align: right;
  white-space: nowrap;
}

.tl-list__label {
  // Holds its hidden «failed»: left to the page, it makes a second scroll there.
  position: relative;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tl-list__row--error .tl-list__label {
  color: var(--err);
}

.tl-list__kind b {
  color: var(--accent-text);
  font-weight: 500;
}

// Phone: time, kind and duration in one line, the whole text under them.
@container (max-width: 640px) {
  .tl-list__row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    padding: 6px 10px;
  }

  .tl-list__label {
    grid-row: 2;
    grid-column: 1 / -1;
    overflow-wrap: anywhere;
    white-space: normal;
  }
}
</style>
