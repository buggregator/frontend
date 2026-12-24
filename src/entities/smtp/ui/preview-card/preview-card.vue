<script lang="ts" setup>
import { computed, defineAsyncComponent } from 'vue'
import { previewText } from '@/shared/lib/formats'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, IconSvg, PreviewCard } from '@/shared/ui'
import { formatInviteWhen, inviteState } from '../../lib/smtp-parts'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import type { SMTP } from '../../types'
import { SmtpRejectLabel } from '../smtp-reject-label'

// Only marked mails need it (#531): its code and CSS load with the first one.
const SmtpRejectNote = defineAsyncComponent(() => import('../smtp-reject-note/smtp-reject-note.vue'))

type Props = {
  event: NormalizedEvent<SMTP>
}

const props = defineProps<Props>()

type Address = { name?: string; email: string }
const people = (list?: Address[] | null) => {
  if (!list?.length) return ''
  const [{ name, email }, ...others] = list
  return `${name ? `${name} <${email}>` : email}${others.length ? ` +${others.length}` : ''}`
}
const from = computed(() => people(props.event.payload.from))
const to = computed(() => people(props.event.payload.to))

// SMTP mock rules (#531): a mail a rule answered keeps its place in the feed,
// marked, with the reply the server sent.
const reject = computed(() => smtpRejectInfo(props.event.payload))
const refused = computed(() => props.event.payload.rejected_recipients ?? [])

// Refused before the mail itself came: there is no subject to show.
const title = computed(() => {
  const { subject, attempt } = props.event.payload
  if (subject) return subject
  return attempt ? `Attempt${to.value ? ` to ${to.value}` : ''}, no mail body` : 'No subject'
})

const textPreview = computed(() => previewText(props.event.payload.text))

// #6829: the invite in one line.
const invite = computed(() => {
  const { calendar } = props.event.payload
  if (!calendar) return null
  const when = formatInviteWhen(calendar)
  return {
    cancelled: inviteState(calendar) === 'cancelled',
    text: [calendar.summary, when].filter(Boolean).join(' · ')
  }
})
</script>

<template>
  <PreviewCard
    :event="event"
    :title="title"
  >
    <template
      v-if="from || to"
      #subtitle
    >
      <HighlightText :text="from" />
      <template v-if="to">
        <IconSvg
          class="smtp-card__arrow"
          name="arrow-right"
          size="xs"
        /><span class="sr-only">to</span>
        <HighlightText :text="to" />
      </template>
    </template>

    <div
      v-if="reject"
      class="smtp-card__reject"
    >
      <SmtpRejectLabel
        :kind="reject.kind"
        :label="reject.label"
      />
      <SmtpRejectNote
        :info="reject"
        :refused="refused.map((r) => r.email)"
      />
    </div>

    <p
      v-if="invite"
      class="smtp-card__invite"
      :class="{ 'smtp-card__invite--cancelled': invite.cancelled }"
      data-test="smtp-list-invite"
    >
      {{ invite.text }}
    </p>

    <p
      v-if="textPreview"
      class="smtp-card__text"
    >
      <HighlightText :text="textPreview" />
    </p>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.smtp-card__arrow {
  display: inline-block;
  margin: 0 5px;
  color: var(--text-3);
  vertical-align: -1px;
}

.smtp-card__reject {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin-top: 6px;
}

.smtp-card__invite {
  color: var(--info);
  font-weight: 500;
}

.smtp-card__invite--cancelled {
  color: var(--text-3);
  text-decoration: line-through;
}

.smtp-card__text {
  @apply line-clamp-2;

  color: var(--text-2);
}
</style>
