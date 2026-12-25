<script lang="ts" setup>
import { computed, h } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, later, PreviewCard } from '@/shared/ui'
import MessageText from '@/shared/ui/message-text/message-text.vue'
import { letterText, letterTitle } from '../../lib/mail-letter'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import type { SMTP, SmtpMeta } from '../../types'

// The first mail of the feed brings it. As tall as most letters meanwhile.
const MailLetter = later(
  () => import('../mail-letter/mail-letter.vue'),
  () => h('div', { style: { height: '214px' } }),
  'Could not load the mail'
)

const props = defineProps<{ event: NormalizedEvent<SMTP, SmtpMeta> }>()

const title = computed(() => letterTitle(props.event.payload))
const text = computed(() => letterText(props.event.payload))
const reject = computed(() => smtpRejectInfo(props.event.payload))
</script>

<template>
  <PreviewCard
    :event="event"
    :summary="title"
  >
    <template #folded>
      <span
        v-if="reject"
        class="smtp-card__refused"
        :class="{ 'smtp-card__refused--partial': reject.kind === 'partial' }"
      >{{ reject.mark.word }}{{ ' ' }}</span>
      <b class="smtp-card__title"><HighlightText :text="title" /></b>
      {{ ' ' }}<MessageText
        flat
        :text="text"
      />
    </template>

    <MailLetter :event="event" />
  </PreviewCard>
</template>

<style lang="scss" scoped>
.smtp-card__title {
  color: var(--text);
  font-weight: 600;
}

.smtp-card__refused {
  color: var(--err);
}

.smtp-card__refused--partial {
  color: var(--warn);
}
</style>
