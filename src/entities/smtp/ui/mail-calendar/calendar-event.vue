<script lang="ts" setup>
import type { EventLook } from '../../lib/mail-calendar'

// The event as a block of a calendar. What it looks like is never told by
// colour alone: filled, outlined, hatched, struck through.
defineProps<{
  look: EventLook
  title: string
  time?: string
  where?: string
  // Room for one line.
  isLow?: boolean
}>()
</script>

<template>
  <div
    class="cal-event"
    :class="[`cal-event--${look}`, { 'cal-event--low': isLow }]"
  >
    <b>{{ title }}</b>
    <span v-if="time">{{ time }}</span>
    <span
      v-if="where && !isLow"
      class="cal-event__where"
    >{{ where }}</span>
  </div>
</template>

<style lang="scss" scoped>
.cal-event {
  overflow: hidden;
  padding: 5px 7px;
  border-radius: 6px;
  background: var(--c-ev);
  color: var(--c-on);
  font-size: 12px;
  line-height: 1.3;
  text-align: left;

  b {
    display: block;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  span {
    display: block;
  }
}

.cal-event--low {
  padding-block: 2px;
  text-overflow: ellipsis;
  white-space: nowrap;

  b,
  span {
    display: inline;
  }

  span {
    margin-left: 6px;
  }
}

.cal-event--ask,
.cal-event--maybe {
  background: var(--c-bg);
  box-shadow: inset 0 0 0 1.5px var(--c-ink);
  color: var(--c-ink);
}

.cal-event--maybe {
  background: repeating-linear-gradient(-45deg, var(--c-pale) 0 6px, var(--c-bg) 6px 12px);
}

.cal-event--off,
.cal-event--no {
  background: var(--c-offbg);
  color: var(--c-off);

  b,
  span:not(.cal-event__where) {
    text-decoration: line-through;
  }
}

.cal-event--no {
  background: var(--c-bg);
  box-shadow: inset 0 0 0 1px var(--c-off);
}
</style>
