<script lang="ts" setup>
import { computed } from 'vue'
import { HighlightText } from '@/shared/ui'
import { formatInviteWhen, inviteState } from '../../lib/smtp-parts'
import type { SMTPCalendar } from '../../types'

// The invitation in a letter: a leaf of the calendar, what and when.
const props = defineProps<{ calendar: SMTPCalendar }>()

const when = computed(() => formatInviteWhen(props.calendar))
// «Tue, 29 Dec 2026, 14:00»: the leaf shows the same day as the words.
const leaf = computed(() => when.value.match(/(?<day>\d{1,2}) (?<month>\p{L}{3})/u)?.groups)
const isOff = computed(() => inviteState(props.calendar) === 'cancelled')
</script>

<template>
  <div
    class="mail-invite"
    :class="{ 'mail-invite--off': isOff }"
    data-test="smtp-list-invite"
  >
    <span
      v-if="leaf"
      class="mail-invite__leaf"
      aria-hidden="true"
    >
      <span class="mail-invite__month">{{ leaf.month }}</span>
      <span class="mail-invite__day">{{ leaf.day }}</span>
    </span>
    <div>
      <p class="mail-invite__what">
        <HighlightText :text="calendar.summary" />
      </p>
      <p>
        <component :is="isOff ? 's' : 'span'">
          {{ when }}
        </component>
        <template v-if="isOff">
          {{ when ? ', cancelled' : 'Cancelled' }}
        </template>
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.mail-invite {
  display: flex;
  align-items: center;
  gap: 11px;
  margin: 7px 0 5px;
  color: var(--text-2);
  line-height: 18px;
}

.mail-invite__what {
  color: var(--text);
  font-weight: 600;
}

.mail-invite__leaf {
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

.mail-invite__month {
  background: rgb(var(--blue-600));
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
}

.mail-invite__day {
  font-size: 17px;
  font-weight: 700;
  line-height: 25px;
}

.mail-invite--off {
  .mail-invite__month {
    background: var(--field-hover);
    color: var(--text-2);
  }

  .mail-invite__day {
    color: var(--text-3);
    text-decoration: line-through;
  }
}
</style>
