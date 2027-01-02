<script lang="ts" setup>
import { computed } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { formatDate } from '@/shared/lib/formats/date-time'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView } from '@/shared/ui'
import { senderName } from '../../lib/phone'
import { rowTime } from '../../lib/phone-history'
import type { SmsMeta, SmsPayload } from '../../types'
import { SmsCutProbe } from '../sms-phones'
import SmsNotes from './sms-notes.vue'
import { useSmsSections } from './use-sms-sections'

type Props = {
  event: NormalizedEvent<SmsPayload, SmsMeta>
}

const props = defineProps<Props>()

const { sections, message, facts, cuts } = useSmsSections(() => props.event)

const payload = computed(() => props.event.payload)
const date = computed(() =>
  props.event.date ? formatDate(props.event.date) : ''
)
</script>

<template>
  <EventView
    :type="event.type"
    :title="senderName(message.from)"
    :sections="sections"
  >
    <template #note>
      <SmsCutProbe
        :from="message.from"
        :message="message.message"
        :time="rowTime(event.date, event.date)"
        :facts="facts"
        @measured="cuts = $event"
      />
      <SmsNotes
        :payload="payload"
        :facts="facts"
      />
    </template>

    <template #subtitle>
      <p class="sms-to">
        to <b>{{ payload.to || 'no recipient' }}</b>
      </p>
    </template>

    <template #facts>
      <EventTag v-if="payload.gateway">
        {{ payload.gateway }}
      </EventTag>
      <EventTag v-if="facts.count.parts">
        {{ plainCountOf(facts.count.parts, 'part') }}
      </EventTag>
      <time
        v-if="date"
        class="sms-date"
      >{{ date }}</time>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.sms-to {
  margin-top: 3px;
  color: var(--text-2);
  font-size: 13.5px;
  overflow-wrap: anywhere;

  b {
    @apply font-mono;

    color: var(--text);
    font-size: 13px;
    font-weight: 500;
  }
}

.sms-date {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
