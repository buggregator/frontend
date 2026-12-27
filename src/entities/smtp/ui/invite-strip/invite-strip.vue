<script lang="ts" setup>
import { computed } from 'vue'
import { AppButton, useSectionTabs } from '@/shared/ui'
import { formatInviteWhen, inviteState, inviteStateLabel } from '../../lib/smtp-parts'
import type { SMTPCalendar } from '../../types'
import { InviteLeaf } from '../invite-leaf'

// Over the mail: what it invites to and when. The calendar tab has the rest,
// so on that tab the strip is not there.
const props = defineProps<{ calendar: SMTPCalendar; tabId: string }>()

const tabs = useSectionTabs()
const state = computed(() => inviteState(props.calendar))
const isOff = computed(() => state.value === 'cancelled')
const when = computed(() => formatInviteWhen(props.calendar))
</script>

<template>
  <section
    v-if="tabs?.openId.value !== tabId"
    class="invite-strip"
    :class="{ 'invite-strip--off': isOff }"
    aria-label="Invitation"
    data-test="invite-strip"
  >
    <div class="invite-strip__row">
      <InviteLeaf
        :calendar="calendar"
        :is-off="isOff"
      />
      <div class="invite-strip__about">
        <p class="invite-strip__state">
          {{ inviteStateLabel[state] }}
        </p>
        <p class="invite-strip__title">
          {{ calendar.summary || '(no title)' }}
        </p>
        <p
          v-if="when"
          class="invite-strip__when"
          data-test="invite-when"
        >
          {{ when }}
        </p>
      </div>
      <AppButton
        v-if="tabs"
        class="invite-strip__open"
        icon="calendar"
        data-test="invite-open-calendar"
        @click="tabs.open(tabId)"
      >
        See in the calendar
      </AppButton>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.invite-strip {
  container: invite-strip / inline-size;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  line-height: 1.45;
}

.invite-strip__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 13px;
  padding: 9px 10px 9px 11px;
}

.invite-strip__about {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.invite-strip__state {
  color: var(--info);
  font-weight: 600;

  .invite-strip--off & {
    color: var(--err);
  }
}

.invite-strip__title {
  font-weight: 600;

  .invite-strip--off & {
    color: var(--text-2);
    text-decoration: line-through;
  }
}

.invite-strip__when {
  color: var(--text-2);
}

@container invite-strip (max-width: 520px) {
  .invite-strip__open {
    flex: 1 0 100%;
    justify-content: center;
  }
}
</style>
