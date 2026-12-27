<script lang="ts" setup>
import { computed } from 'vue'
import {
  isOnDay,
  monthOf,
  weekdayShort,
  type CalendarPlace,
  type EventLook
} from '../../lib/mail-calendar'
import CalendarEvent from './calendar-event.vue'

// The month of the event. A narrow one has room for a mark, not for words.
const props = defineProps<{ place: CalendarPlace; look: EventLook; title: string }>()

const cells = computed(() =>
  monthOf(props.place.day).map((day) => ({
    key: day.getTime(),
    day,
    isOther: day.getUTCMonth() !== props.place.day.getUTCMonth(),
    isOn: isOnDay(props.place, day)
  }))
)
</script>

<template>
  <div
    class="cal-month"
    aria-hidden="true"
  >
    <span
      v-for="{ key, day } in cells.slice(0, 7)"
      :key="`name-${key}`"
    >{{
      weekdayShort(day)
    }}</span>
    <div
      v-for="cell in cells"
      :key="cell.key"
      :class="{ 'is-other': cell.isOther, 'is-on': cell.isOn, 'is-off': look === 'off' }"
    >
      <i>{{ cell.day.getUTCDate() }}</i>
      <CalendarEvent
        v-if="cell.isOn"
        class="cal-month__event"
        is-low
        :look="look"
        :title="title"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.cal-month {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));

  > span {
    padding: 4px 0 7px;
    color: var(--c-2);
    font-size: 12px;
    text-align: center;
  }

  > div {
    min-height: 72px;
    padding: 4px;
    border-top: 1px solid var(--c-line);

    &:not(:nth-child(7n + 1)) {
      border-left: 1px solid var(--c-line);
    }

    > i {
      display: block;
      width: 24px;
      border-radius: 12px;
      font-size: 12.5px;
      font-style: normal;
      line-height: 24px;
      text-align: center;
    }
  }

  .is-other {
    background: var(--c-soft);
    color: var(--c-2);
  }

  .is-on > i {
    background: var(--c-ev);
    color: var(--c-on);
    font-weight: 650;
  }

  .is-on.is-off > i {
    background: var(--c-offbg);
    color: var(--c-text);
  }
}

.cal-month__event {
  margin-top: 3px;
}

@container mail-cal (max-width: 520px) {
  .cal-month > div {
    min-height: 48px;
  }

  .cal-month__event {
    height: 7px;
    padding: 0;
    font-size: 0;
  }
}
</style>
