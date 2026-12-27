<script lang="ts" setup>
import { computed } from 'vue'
import { calendarPlace, monthShort } from '../../lib/mail-calendar'
import type { SMTPCalendar } from '../../types'

// A leaf of a tear-off calendar with the first day of the event. Nothing when
// the invite has no date. The words beside it say the same day.
const props = defineProps<{ calendar: SMTPCalendar; isOff?: boolean }>()

const day = computed(() => calendarPlace(props.calendar)?.day)
</script>

<template>
  <span
    v-if="day"
    class="invite-leaf"
    :class="{ 'invite-leaf--off': isOff }"
    aria-hidden="true"
  >
    <span class="invite-leaf__month">{{ monthShort(day) }}</span>
    <span class="invite-leaf__day">{{ day.getUTCDate() }}</span>
  </span>
</template>

<style lang="scss" scoped>
.invite-leaf {
  display: grid;
  flex: none;
  grid-template-rows: 14px 1fr;
  width: 38px;
  height: 40px;
  overflow: hidden;
  border-radius: 5px;
  background: var(--card);
  box-shadow: inset 0 0 0 1px var(--line);
  color: var(--text);
  text-align: center;
}

.invite-leaf__month {
  background: rgb(var(--blue-600));
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
}

.invite-leaf__day {
  font-size: 17px;
  font-weight: 700;
  line-height: 25px;
}

.invite-leaf--off {
  .invite-leaf__month {
    background: var(--field-hover);
    color: var(--text-2);
  }

  .invite-leaf__day {
    color: var(--text-3);
    text-decoration: line-through;
  }
}
</style>
