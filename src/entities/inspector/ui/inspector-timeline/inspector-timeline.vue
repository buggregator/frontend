<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { CodeSnippet, KeyValues, SectionCard } from '@/shared/ui'
import { msText, type SegmentRow, timeOutside } from '../../lib/inspector-segments'

// Where the time of a transaction went: a bar per measured part, on the time of
// the whole. A part unfolds to its query, or to when it ran.
type Props = {
  rows: SegmentRow[]
  // How long the transaction took, ms.
  duration: number
}

const props = defineProps<Props>()

const uid = useId()
const opened = ref<number | null>(null)
const toggle = (i: number) => (opened.value = opened.value === i ? null : i)

const summary = computed(() => {
  const count = props.rows.length
  const parts = plainCountOf(count, 'part')
  if (!props.duration) return parts
  return `${parts}, ${msText(timeOutside(props.rows, props.duration))} outside of ${count === 1 ? 'it' : 'them'}`
})
const details = (row: SegmentRow) => [
  { label: 'Starts at', value: msText(row.start) },
  { label: 'Took', value: msText(row.duration) },
  { label: 'Kind', value: row.type },
  { label: 'Connection', value: row.connection }
]
</script>

<template>
  <SectionCard
    title="Where the time went"
    flush
  >
    <template
      v-if="rows.length"
      #actions
    >
      <span class="timeline__summary">{{ summary }}</span>
    </template>

    <p
      v-if="!rows.length"
      class="timeline__none"
    >
      The app sent only the time of the whole, no parts.
    </p>
    <ul
      v-else
      class="timeline"
    >
      <li
        v-for="(row, i) in rows"
        :key="i"
        class="timeline__part"
      >
        <button
          type="button"
          class="timeline__row"
          :class="{ 'timeline__row--open': opened === i }"
          :aria-expanded="opened === i"
          :aria-controls="opened === i ? `${uid}-${i}` : undefined"
          :title="row.label"
          data-test="inspector-part"
          @click="toggle(i)"
        >
          <span class="timeline__kind">{{ row.kind }}</span>
          <span class="timeline__label">{{ row.label }}</span>
          <span class="timeline__track"><span
            class="timeline__bar"
            :class="{ 'timeline__bar--longest': row.isLongest }"
            :style="{ left: `min(${row.left}%, 100% - 3px)`, width: `max(3px, ${row.width}%)` }"
          /></span>
          <span class="timeline__time">{{ msText(row.duration) }}</span>
        </button>
        <div
          v-if="opened === i"
          :id="`${uid}-${i}`"
          class="timeline__details"
        >
          <div
            v-if="row.sql"
            class="timeline__sql"
          >
            <CodeSnippet
              :code="row.sql"
              language="sql"
              wrap
            />
          </div>
          <KeyValues :rows="details(row)" />
        </div>
      </li>
    </ul>
  </SectionCard>
</template>

<style lang="scss" scoped>
.timeline {
  container: timeline / inline-size;
}

.timeline__summary {
  padding-right: 6px;
  color: var(--text-3);
  font-size: 12.5px;
}

.timeline__none {
  padding: 12px 14px;
  color: var(--text-2);
  font-size: 13px;
}

.timeline__part + .timeline__part,
.timeline__details {
  border-top: 1px solid var(--edge);
}

.timeline__row {
  display: grid;
  grid-template-columns: 62px minmax(0, 1.1fr) minmax(0, 1fr) 70px;
  gap: 0 12px;
  align-items: center;
  width: 100%;
  min-height: 32px;
  padding: 0 14px;
  color: var(--text);
  font-size: 12.5px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.timeline__row--open {
  background: var(--chosen);
}

.timeline__kind,
.timeline__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.timeline__kind {
  color: var(--text-3);
}

.timeline__row--open .timeline__kind {
  color: var(--text-2);
}

.timeline__label,
.timeline__time {
  @apply font-mono;

  font-size: 12px;
}

.timeline__time {
  text-align: right;
  white-space: nowrap;
}

// Drawn to the end of the transaction: time no part has measured is seen too.
// Mixed from the text, so it stays apart from a row hovered or open.
.timeline__track {
  position: relative;
  height: 10px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--text) 18%, transparent);
}

.timeline__bar {
  position: absolute;
  top: 0;
  height: 100%;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.timeline__bar--longest {
  background: var(--accent);
}

.timeline__sql {
  border-bottom: 1px solid var(--edge);
}

@container timeline (max-width: 640px) {
  .timeline__row {
    grid-template-columns: 50px minmax(0, 1fr) auto;
    padding: 6px 12px;
  }

  .timeline__track {
    grid-row: 2;
    grid-column: 1 / -1;
    height: 6px;
    margin-top: 6px;
  }
}
</style>
