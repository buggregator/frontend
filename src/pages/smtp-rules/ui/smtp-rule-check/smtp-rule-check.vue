<script lang="ts" setup>
import { computed } from 'vue'
import { checkRuleAgainstMails, type SmtpRuleInput } from '@/entities/smtp'
import { browserUnixClock } from '@/shared/lib/formats/browser-time'
import type { FeedAnswer } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import { IconSvg } from '@/shared/ui'

// «On the last 20 mails: N would be refused» (#531, design A): the draft checked
// in the browser against the stored mails, live while it is edited.
type Props = {
  rule: SmtpRuleInput
  events: ServerEvent<unknown>[]
  // Of the server, about the stored mails.
  answer?: FeedAnswer
}

const props = withDefaults(defineProps<Props>(), { answer: 'ready' })

const check = computed(() => checkRuleAgainstMails(props.rule, props.events))
const shown = computed(() => check.value.matched.slice(0, 5))

const NONE = {
  loading: 'Loading the stored mails…',
  error: 'Could not load the stored mails to check the rule against',
  ready: 'No stored mails to check the rule against yet'
}
const title = computed(() => {
  const c = check.value
  if (!c.checked) return NONE[props.answer]
  if (c.unsupported) return 'Header conditions cannot be checked here'
  const { action, probability } = props.rule
  const what = { reply: 'refused', disconnect: 'cut off', accept: 'held back' }[action]
  const hits = `On the last ${c.checked === 1 ? 'mail' : `${c.checked} mails`}: ${c.matched.length} of ${c.checked}`
  if (probability === 100) return `${hits} would be ${what}`
  // An empty or wrong «How often» has its own error at the field.
  const isShare = probability >= 1 && probability < 100
  return isShare && c.matched.length
    ? `${hits} match, about ${probability} % of them would be ${what}`
    : `${hits} match`
})

const note = computed(() => {
  const c = check.value
  if (c.unsupported) return 'The stored list has no headers. Send a test mail and watch the feed.'
  // To hang up or to accept later is about the whole mail.
  const isPerRecipient = props.rule.stage === 'rcpt' && props.rule.action === 'reply'
  return isPerRecipient && c.matched.length ? 'only the matching recipients are refused' : ''
})

const addr = (e: ServerEvent<unknown>) => {
  const p = e.payload as { to?: { email: string }[]; subject?: string }
  return p.to?.[0]?.email ?? ''
}
const time = (e: ServerEvent<unknown>) =>
  browserUnixClock(e.timestamp)
</script>

<template>
  <section
    class="smtp-check"
    :class="{ 'smtp-check--hit': check.matched.length }"
    aria-live="polite"
    data-test="smtp-rule-check"
  >
    <p class="smtp-check__title">
      <IconSvg
        :name="check.matched.length ? 'check' : 'circle'"
        size="sm"
      />
      {{ title }}
    </p>
    <p
      v-if="note"
      class="smtp-check__note"
    >
      {{ note }}
    </p>
    <ul
      v-if="shown.length"
      class="smtp-check__list"
    >
      <li
        v-for="e in shown"
        :key="e.uuid"
      >
        <RouterLink
          :to="`/smtp/${e.uuid}`"
          class="smtp-check__mail"
        >
          <span class="smtp-check__addr">{{ addr(e) || '—' }}</span>
          <span class="smtp-check__time">{{ time(e) }}</span>
        </RouterLink>
      </li>
    </ul>
    <p
      v-if="check.matched.length > shown.length"
      class="smtp-check__note"
    >
      and {{ check.matched.length - shown.length }} more
    </p>
  </section>
</template>

<style lang="scss" scoped>
.smtp-check {
  @apply flex flex-col gap-1 p-3 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900;
}

.smtp-check__title {
  @apply flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100;
}

.smtp-check--hit .smtp-check__title .icon-svg {
  @apply text-green-700 dark:text-green-300;
}

.smtp-check__note {
  @apply text-xs text-gray-500 dark:text-gray-400;
}

.smtp-check__list {
  @apply flex flex-col;
}

.smtp-check__mail {
  @apply flex items-center gap-2 py-0.5 rounded font-mono text-xs text-gray-700 dark:text-gray-200 hover:underline;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;
}

.smtp-check__addr {
  @apply truncate;
}

.smtp-check__time {
  @apply text-gray-500 dark:text-gray-400;
}
</style>
