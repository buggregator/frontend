<script lang="ts" setup>
import { computed } from 'vue'
import { HighlightText } from '@/shared/ui'
import { formatInviteWhen, inviteState } from '../../lib/smtp-parts'
import type { SMTPCalendar } from '../../types'
import { InviteLeaf } from '../invite-leaf'

// The invitation in a letter: a leaf of the calendar, what and when.
const props = defineProps<{ calendar: SMTPCalendar }>()

const when = computed(() => formatInviteWhen(props.calendar))
const isOff = computed(() => inviteState(props.calendar) === 'cancelled')
</script>

<template>
  <div
    class="mail-invite"
    data-test="smtp-list-invite"
  >
    <InviteLeaf
      :calendar="calendar"
      :is-off="isOff"
    />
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
</style>
