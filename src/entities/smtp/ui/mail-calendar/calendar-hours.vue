<script lang="ts" setup>
import { computed } from 'vue'
import {
  clockText,
  hoursAround,
  isOnDay,
  placeTime,
  weekdayShort,
  weekOf,
  type CalendarPlace,
  type EventLook
} from '../../lib/mail-calendar'
import CalendarEvent from './calendar-event.vue'

// The week of the event or its one day, with the hours around it. In the slot:
// the event opened, beside its block (a week only).
const props = defineProps<{
  place: CalendarPlace
  look: EventLook
  title: string
  where?: string
  isDay?: boolean
}>()

const week = computed(() => weekOf(props.place.day))
const index = computed(() => (props.place.day.getUTCDay() + 6) % 7)
const columns = computed(() => (props.isDay ? [props.place.day] : week.value))

const ROWS = { day: { count: 4, height: 46 }, week: { count: 7, height: 50 } }
const LEAST_ROW = 26
const rows = computed(() => ROWS[props.isDay ? 'day' : 'week'])
const hours = computed(() => hoursAround(props.place, rows.value.count))
// A long event: more hours, each lower.
const height = computed(() =>
  Math.max(LEAST_ROW, Math.round((rows.value.count * rows.value.height) / hours.value.count))
)
// Down to midnight: a long opened event makes the grid taller, the rest is cut off.
const labels = computed(() =>
  Array.from({ length: 24 - hours.value.first }, (_, i) => clockText(hours.value.first + i))
)

// Drawn as half an hour when the invite has no end; never lower than a line.
const block = computed(() => {
  const { from, to } = props.place
  if (from === null) return null
  const tall = Math.max(21, ((to ?? from + 0.5) - from) * height.value - 2)
  return {
    top: (from - hours.value.first) * height.value + 1,
    tall,
    isLow: tall < 34,
    hasThreeLines: tall >= 66
  }
})
const blockStyle = computed(
  () => block.value && { top: `${block.value.top}px`, height: `${block.value.tall}px` }
)
const time = computed(() => placeTime(props.place))

// The part of the bar inside this week.
const barStyle = computed(() => ({
  gridColumn: props.isDay
    ? '2'
    : `${index.value + 2} / span ${Math.min(props.place.days, 7 - index.value)}`
}))

// The opened event stands on the side with more room, its arrow at the block.
const DEEP = 150
const popStyle = computed(() => {
  const top = block.value?.top ?? 0
  const down = Math.max(0, top - DEEP)
  return { '--col': index.value, '--down': `${down}px`, '--arrow': `${top - down + 11}px` }
})
const popSide = computed(() => {
  if (!block.value) return 'under'
  return index.value > 3 ? 'left' : 'right'
})
</script>

<template>
  <div class="cal-hours">
    <div
      class="cal-hours__days"
      :class="{ 'cal-hours__days--strip': isDay }"
      aria-hidden="true"
    >
      <span v-if="!isDay" />
      <span
        v-for="day in week"
        :key="day.getTime()"
        :class="{ 'is-on': isOnDay(place, day), 'is-off': look === 'off' }"
      >{{ weekdayShort(day) }}<b>{{ day.getUTCDate() }}</b></span>
    </div>

    <div
      v-if="!block"
      class="cal-hours__bar"
      :class="{ 'cal-hours__bar--day': isDay }"
      aria-hidden="true"
    >
      <i>{{ place.allDay ? 'all day' : '' }}</i>
      <CalendarEvent
        is-low
        :look="look"
        :title="title"
        :style="barStyle"
        data-test="calendar-bar"
      />
    </div>

    <div
      class="cal-hours__grid"
      :class="{ 'cal-hours__grid--day': isDay }"
      :style="{ '--row': `${height}px`, minHeight: `${hours.count * height + 10}px` }"
    >
      <div
        class="cal-hours__clock"
        aria-hidden="true"
      >
        <span
          v-for="(label, i) in labels"
          :key="label"
          :style="{ top: `${i * height + 10}px` }"
        >{{
          label
        }}</span>
      </div>
      <div
        v-for="(day, i) in columns"
        :key="day.getTime()"
        class="cal-hours__col"
        :class="{ 'cal-hours__col--weekend': [0, 6].includes(day.getUTCDay()) }"
        :style="{ gridColumn: i + 2 }"
        aria-hidden="true"
      >
        <CalendarEvent
          v-if="block && blockStyle && (isDay || i === index)"
          class="cal-hours__event"
          :look="look"
          :title="title"
          :time="time"
          :where="block.hasThreeLines ? where : undefined"
          :is-low="block.isLow"
          :style="blockStyle"
          data-test="calendar-block"
        />
      </div>
      <div
        v-if="$slots.default"
        class="cal-hours__pop"
        :class="`cal-hours__pop--${popSide}`"
        :style="popStyle"
      >
        <slot />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.cal-hours__days,
.cal-hours__bar,
.cal-hours__grid {
  display: grid;
  grid-template-columns: 46px repeat(7, minmax(0, 1fr));
}

.cal-hours__bar--day,
.cal-hours__grid--day {
  grid-template-columns: 46px minmax(0, 1fr);
}

.cal-hours__days {
  border-bottom: 1px solid var(--c-line);

  > span {
    padding: 3px 0 7px;
    color: var(--c-2);
    font-size: 12px;
    text-align: center;
  }

  b {
    display: block;
    width: 30px;
    margin: 1px auto 0;
    border-radius: 15px;
    color: var(--c-text);
    font-size: 17px;
    font-weight: 500;
    line-height: 30px;
  }

  .is-on {
    color: var(--c-ink);
    font-weight: 600;

    b {
      background: var(--c-ev);
      color: var(--c-on);
      font-weight: 650;
    }
  }

  .is-on.is-off {
    color: var(--c-2);

    b {
      background: var(--c-offbg);
      color: var(--c-text);
    }
  }
}

.cal-hours__days--strip {
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.cal-hours__bar {
  align-items: center;
  min-height: 32px;
  padding: 4px 0;
  border-bottom: 1px solid var(--c-line);

  i {
    padding-right: 7px;
    color: var(--c-2);
    font-size: 11px;
    font-style: normal;
    line-height: 1.1;
    text-align: right;
  }

  .cal-event {
    margin: 0 3px;
    padding: 4px 8px;
  }
}

.cal-hours__grid {
  padding-top: 10px;
  background: repeating-linear-gradient(var(--c-line) 0 1px, transparent 1px var(--row)) 46px 10px /
    100% 100% no-repeat;

  > * {
    grid-row: 1;
  }
}

.cal-hours__clock {
  position: relative;
  grid-column: 1;
  // No half of a label at the lower edge.
  margin: -10px 0 8px;
  overflow: hidden;
  color: var(--c-2);
  font-size: 11px;

  span {
    position: absolute;
    right: 7px;
    transform: translateY(-50%);
  }
}

.cal-hours__col {
  position: relative;
  border-left: 1px solid var(--c-line);
}

.cal-hours__col--weekend {
  background: color-mix(in srgb, var(--c-soft) 70%, transparent);
}

.cal-hours__event {
  position: absolute;
  right: 3px;
  left: 2px;

  .cal-hours__grid--day & {
    right: 12px;
    padding-inline: 11px;
    font-size: 13px;
  }

  .cal-hours__grid--day &:not(.cal-event--low) {
    padding-block: 8px;
  }
}

.cal-hours__pop {
  // Between the block and the edge there are three days at least.
  --pop: min(318px, 46cqw, calc((100cqw - 46px) * 3 / 7 - 22px));
  --day: calc((100% - 46px) / 7);

  position: relative;
  z-index: 1;
  grid-column: 1 / -1;
  align-self: start;
  width: var(--pop);
  margin: calc(var(--down) - 4px) 0 12px;
  border-radius: 10px;
  background: var(--c-pop);
  box-shadow:
    0 0 0 1px var(--c-line),
    0 16px 40px -10px rgb(0 0 0 / 38%);

  &::before {
    position: absolute;
    top: var(--arrow);
    width: 12px;
    height: 12px;
    background: inherit;
    transform: rotate(45deg);
    content: '';
  }
}

.cal-hours__pop--right {
  margin-left: calc(46px + var(--day) * (var(--col) + 1) + 10px);

  &::before {
    left: -6px;
    box-shadow: -1px 1px 0 var(--c-line);
  }
}

.cal-hours__pop--left {
  justify-self: end;
  margin-right: calc(var(--day) * (7 - var(--col)) + 12px);

  &::before {
    right: -6px;
    box-shadow: 1px -1px 0 var(--c-line);
  }
}

.cal-hours__pop--under {
  margin-top: 4px;
  margin-left: min(calc(46px + var(--day) * var(--col) + 4px), calc(100% - var(--pop) - 12px));

  &::before {
    content: none;
  }
}
</style>
