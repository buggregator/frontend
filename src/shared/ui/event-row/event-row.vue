<script lang="ts" setup>
import { computed, useId } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { EventSummary } from '../../types'
import { EventTile } from '../event-tile'
import { HighlightText } from '../highlight-text'

// One event in a dense list, the same for every type: the tile, the title, the
// second line, the time. What it says comes ready, as a summary.
type Props = {
  type: string
  summary: EventSummary
  to: RouteLocationRaw
  time?: string
  timeHint?: string
  // Nobody has opened it yet.
  hot?: boolean
  // It came a moment ago.
  fresh?: boolean
  selected?: boolean
  // How many equal ones stand behind this row.
  count?: number
  // The second line beside the title: a row that only counts.
  short?: boolean
  // The request it belongs to, where rows are not grouped by it.
  request?: string
  // The value under the title; the line of an error only where the list is wide.
  withCode?: boolean
}

const props = withDefaults(defineProps<Props>(), { time: '', timeHint: undefined, count: 1, request: '' })

// The state and the number stand beside the link: a person who tabs through
// the rows hears them with it.
const id = useId()
const about = computed(() =>
  [props.count > 1 && `${id}-count`, props.summary.state && `${id}-line`].filter(Boolean).join(' ')
)
</script>

<template>
  <div
    class="event-row"
    :class="{
      'event-row--short': short,
      'event-row--selected': selected,
      'event-row--fresh': fresh
    }"
    :data-type="type"
  >
    <EventTile
      class="event-row__tile"
      :type="type"
      :hot="hot"
      size="s"
    />

    <div class="event-row__text">
      <div class="event-row__title">
        <!-- The link covers the whole row; the actions lie above it. -->
        <RouterLink
          :to="to"
          class="event-row__link"
          :class="{ 'event-row__link--mono': summary.mono }"
          :aria-current="selected ? 'true' : undefined"
          :aria-describedby="about || undefined"
          :title="summary.title"
        >
          <span class="sr-only">{{ summary.kind }}<template v-if="hot">, not opened yet</template>: </span><HighlightText :text="summary.title" />
        </RouterLink>
        <!-- eslint-disable buggregator/no-text-icons -- a multiplication sign: 214 times -->
        <b
          v-if="count > 1"
          :id="`${id}-count`"
          class="event-row__count"
          data-test="event-row-count"
        ><span aria-hidden="true">×</span><span class="sr-only">times</span> {{ count.toLocaleString('en-US') }}</b>
        <!-- eslint-enable buggregator/no-text-icons -->
      </div>
      <div
        v-if="summary.line || summary.state"
        :id="`${id}-line`"
        class="event-row__line"
      >
        <b
          v-if="summary.state"
          class="event-row__state"
          :class="summary.tone && `event-row__state--${summary.tone}`"
        >{{ summary.state }}</b>
        <HighlightText :text="summary.line" />
      </div>
      <div
        v-if="request"
        class="event-row__line"
      >
        {{ request }}
      </div>
      <code
        v-if="withCode && summary.code"
        class="event-row__code"
      ><HighlightText :text="summary.code" /></code>
      <slot name="under" />
    </div>

    <slot name="tag" />
    <time
      v-if="time"
      class="event-row__time"
      :title="timeHint"
    >{{ time }}</time>
    <div
      v-if="$slots.actions"
      class="event-row__actions"
    >
      <slot name="actions" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
@mixin cut {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-row {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 6px 8px;
  border-radius: 8px;
  color: var(--text);
  font-size: 13px;
  line-height: 18px;

  &:not(.event-row--selected):hover {
    background: var(--field);

    // The red of today's look is weak on this ground.
    .event-row__state--err {
      color: color-mix(in srgb, var(--err) 75%, var(--text));
    }
  }
}

.event-row__text {
  flex: 1;
  min-width: 0;
}

// In a short row the title and the line share the width.
.event-row__title {
  display: flex;
  min-width: 0;
  gap: 6px;
}

.event-row__link {
  @include cut;

  color: inherit;

  &::after {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    content: '';
  }

  &:focus-visible {
    outline: none;

    &::after {
      border-radius: 8px;
      box-shadow: inset 0 0 0 2px var(--focus);
    }
  }
}

.event-row[data-type='sentry'] .event-row__link {
  font-weight: 600;
}

.event-row__link--mono {
  @apply font-mono;

  font-size: 12.5px;
}

.event-row__count {
  flex: none;
  color: var(--text-2);
  font-weight: 500;
}

.event-row__line {
  @include cut;

  color: var(--text-2);
  font-size: 12.5px;
}

.event-row__state {
  margin-right: 6px;
  font-weight: 600;
}

.event-row__state--err {
  color: var(--err);
}

.event-row__state--warn {
  color: var(--warn);
}

.event-row__code {
  @include cut;
  @apply font-mono;

  display: block;
  margin-top: 3px;
  color: var(--text-2);
  font-size: 12px;
}

// The line that broke needs room.
.event-row[data-type='sentry'] .event-row__code {
  @container (max-width: 699px) {
    display: none;
  }
}

.event-row__time {
  @apply font-mono;

  flex: none;
  color: var(--text-2);
  font-size: 12px;
}

.event-row__actions {
  position: absolute;
  top: 0;
  right: 4px;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 2px;
  padding-left: 8px;
  background: var(--field);
  opacity: 0;
  pointer-events: none;
}

.event-row:hover .event-row__actions,
.event-row__actions:focus-within {
  opacity: 1;
  pointer-events: auto;
}

.event-row--short {
  align-items: center;
  padding-block: 5px;

  .event-row__text {
    display: flex;
    gap: 8px;
  }

  // A long second line gives way first: the number is in the title.
  .event-row__line {
    flex: 1 1000 0;
  }
}

.event-row--fresh::before {
  position: absolute;
  top: 13px;
  left: -5px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--link);
  content: '';
}

.event-row--selected {
  background: var(--chosen);
  color: var(--on-chosen);

  .event-row__line,
  .event-row__state,
  .event-row__time,
  .event-row__count,
  .event-row__code {
    color: inherit;
  }

  .event-row__actions {
    background: var(--chosen);
  }
}

// A finger needs more than 32 px, and has no hover.
@media (pointer: coarse) {
  .event-row {
    min-height: 44px;
  }

  .event-row__actions {
    display: none;
  }
}
</style>
