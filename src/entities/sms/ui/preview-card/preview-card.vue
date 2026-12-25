<script lang="ts" setup>
import { computed } from 'vue'
import { previewText } from '@/shared/lib/formats'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, IconSvg, PreviewCard } from '@/shared/ui'
import { senderName } from '../../lib/phone'
import { smsSummary } from '../../lib/sms-summary'
import type { SmsPayload } from '../../types'

type Props = {
  event: NormalizedEvent<SmsPayload>
}

const props = defineProps<Props>()

const from = computed(() => senderName(props.event.payload.from ?? ''))
const to = computed(() => props.event.payload.to || 'no recipient')
const text = computed(() => previewText(props.event.payload.message, 320))
</script>

<template>
  <PreviewCard
    :event="event"
    :summary="smsSummary(event.payload).title"
  >
    <template #subtitle>
      <HighlightText :text="from" />
      <IconSvg
        class="sms-card__arrow"
        name="arrow-right"
        size="xs"
      /><span class="sr-only">to</span>
      <HighlightText :text="to" />
    </template>

    <!-- An SMS has no subject: its text is what opens it. -->
    <RouterLink
      :to="`/sms/${event.id}`"
      class="sms-card__text"
      data-test="sms-card-text"
    >
      <HighlightText :text="text || 'No text'" />
    </RouterLink>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.sms-card__arrow {
  display: inline-block;
  margin: 0 5px;
  color: var(--text-3);
  vertical-align: -1px;
}

.sms-card__text {
  @apply line-clamp-3;

  color: var(--text-2);
  overflow-wrap: anywhere;

  &:hover {
    color: var(--link);
  }
}
</style>
