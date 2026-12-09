<script lang="ts" setup>
import { computed, defineAsyncComponent } from 'vue'
import { previewText } from '@/shared/lib/formats'
import type { NormalizedEvent } from '@/shared/types'
import { AddressFlow, PreviewCard } from '@/shared/ui'
import { formatInviteWhen, inviteState, listBadges } from '../../lib/smtp-parts'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import type { SMTP } from '../../types'
import { SmtpRejectLabel } from '../smtp-reject-label'

// Only marked mails need it (#531): its code and CSS load with the first one.
const SmtpRejectNote = defineAsyncComponent(() => import('../smtp-reject-note/smtp-reject-note.vue'))

type Props = {
  event: NormalizedEvent<SMTP>
}

const props = defineProps<Props>()
const eventLink = computed(() => `/smtp/${props.event.id}`)

const emailFrom = computed(() => {
  const from = props.event?.payload?.from?.[0]
  if (!from) return null
  return from.name ? `${from.name} <${from.email}>` : from.email
})

const emailTo = computed(() => {
  const to = props.event?.payload?.to?.[0]
  if (!to) return null
  return to.name ? `${to.name} <${to.email}>` : to.email
})

// SMTP mock rules (#531): a mail a rule answered keeps its place in the feed,
// marked, with the reply the server sent.
const reject = computed(() => smtpRejectInfo(props.event?.payload))
const isAttempt = computed(() => !!props.event?.payload?.attempt)
const refused = computed(() => props.event?.payload?.rejected_recipients ?? [])

const textPreview = computed(() => previewText(props.event?.payload?.text))

const hasHtml = computed(() => !!props.event?.payload?.html)

// #6829: «Watch», «AMP», «Invite» / «Cancelled», and the invite in one line.
const badges = computed(() => listBadges(props.event?.payload ?? {}))
const invite = computed(() => {
  const calendar = props.event?.payload?.calendar
  if (!calendar) return null
  const when = formatInviteWhen(calendar)
  return {
    cancelled: inviteState(calendar) === 'cancelled',
    text: [calendar.summary, when].filter(Boolean).join(' · '),
  }
})
</script>

<template>
  <PreviewCard :event="event">
    <RouterLink
      :to="eventLink"
      class="smtp-body"
      :class="{ 'smtp-body--attempt': isAttempt }"
    >
      <div class="smtp-body__header">
        <h2 class="smtp-body__subject">
          <SmtpRejectLabel
            v-if="reject"
            class="smtp-body__reject"
            :kind="reject.kind"
            :label="reject.label"
          />
          <span
            v-if="isAttempt && !event.payload.subject"
            class="smtp-body__attempt"
          >Attempt · no mail body</span>
          {{ event.payload.subject }}
        </h2>
        <span class="smtp-body__badges">
          <span
            v-for="badge in badges"
            :key="badge"
            class="smtp-body__badge smtp-body__badge--part"
            data-test="smtp-list-badge"
          >{{ badge }}</span>
          <span
            v-if="hasHtml"
            class="smtp-body__badge"
          >HTML</span>
        </span>
      </div>

      <AddressFlow
        class="smtp-body__flow"
        :from="emailFrom"
        :to="emailTo"
      />

      <SmtpRejectNote
        v-if="reject"
        :info="reject"
        :refused="refused.map((r) => r.email)"
      />

      <p
        v-if="invite"
        class="smtp-body__invite"
        :class="{ 'smtp-body__invite--cancelled': invite.cancelled }"
        data-test="smtp-list-invite"
      >
        {{ invite.text }}
      </p>

      <p
        v-if="textPreview"
        class="smtp-body__preview"
      >
        {{ textPreview }}
      </p>
    </RouterLink>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.smtp-body {
  @apply block p-3 rounded cursor-pointer;
  @apply bg-gray-50 dark:bg-gray-900;
  @apply border border-gray-200 dark:border-gray-700;
  @apply hover:border-gray-300 dark:hover:border-gray-600 transition-colors;
}

.smtp-body--attempt {
  @apply border-dashed;
}

.smtp-body__reject {
  @apply mr-2 align-middle;
}

.smtp-body__attempt {
  @apply font-normal opacity-80;
}

.smtp-body__header {
  @apply flex items-start justify-between gap-2 mb-1.5;
}

.smtp-body__subject {
  @apply font-medium text-sm;
}

.smtp-body__badge {
  @apply text-2xs font-mono font-medium px-1.5 py-0.5 rounded flex-shrink-0;
  @apply bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400;
}

.smtp-body__badges {
  @apply flex flex-wrap justify-end gap-1 flex-shrink-0;
}

.smtp-body__badge--part {
  @apply bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300;
}

.smtp-body__invite {
  @apply text-xs font-medium mb-1 text-blue-700 dark:text-blue-300;
}

.smtp-body__invite--cancelled {
  @apply line-through text-gray-500 dark:text-gray-400;
}

.smtp-body__flow {
  @apply mb-1.5;
}

.smtp-body__preview {
  @apply text-xs text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2;
}
</style>
