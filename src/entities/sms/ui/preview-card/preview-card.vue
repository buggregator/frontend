<script lang="ts" setup>
import { computed, h } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, later, PreviewCard } from '@/shared/ui'
import MessageText from '@/shared/ui/message-text/message-text.vue'
import { senderName } from '../../lib/phone'
import { smsFacts } from '../../lib/sms-facts'
import type { SmsPayload } from '../../types'

// The first SMS of the feed brings it. As tall as a short one meanwhile.
const SmsBubble = later(
  () => import('../sms-bubble/sms-bubble.vue'),
  () => h('div', { style: { height: '70px' } }),
  'Could not load the SMS'
)

const props = defineProps<{ event: NormalizedEvent<SmsPayload> }>()

const from = computed(() => senderName(props.event.payload.from ?? ''))
const code = computed(() => smsFacts(props.event.payload).code?.value)
</script>

<template>
  <PreviewCard
    :event="event"
    :summary="from"
  >
    <template #folded>
      <b class="sms-card__from"><HighlightText :text="from" /></b>
      {{ ' ' }}<MessageText
        flat
        :text="event.payload.message || 'No text'"
        :code="code"
      />
    </template>

    <SmsBubble :event="event" />
  </PreviewCard>
</template>

<style lang="scss" scoped>
.sms-card__from {
  color: var(--text);
  font-weight: 600;
}
</style>
