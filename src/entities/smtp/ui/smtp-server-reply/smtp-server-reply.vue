<script lang="ts" setup>
import { computed } from 'vue'
import { smtpRejectInfo, smtpTalk } from '../../lib/smtp-reject'
import { codeMeaning, stageInfo, STAGE_SHORT } from '../../lib/smtp-rule'
import { mailRuleLink, mailRuleSeed, SMTP_RULES_PATH } from '../../lib/smtp-rule-from-mail'
import type { SMTP } from '../../types'
import { SmtpRejectLabel } from '../smtp-reject-label'
import { SmtpTalk } from '../smtp-talk'

// «Server reply» on a mail page (#531, design A): what an SMTP mock rule
// answered, the rule, and the short SMTP dialogue the app had.
type Props = {
  uuid: string
  payload: SMTP
  project?: string | null
}

const props = defineProps<Props>()

const info = computed(() => smtpRejectInfo(props.payload))

const main = computed(() => props.payload.rejected ?? props.payload.rejected_recipients?.[0])

const summary = computed(() => {
  const i = info.value
  if (!i) return ''
  const at = stageInfo(i.stage).label
  if (i.kind === 'dropped') return `The server closed the connection at ${at}. Your app got no reply.`
  if (i.kind === 'partial') {
    return `The server refused ${i.refused.size} of the recipients at RCPT TO and took the mail for the others.`
  }
  if (i.attempt) return `Refused at ${at}, before DATA: the server never got the body. Your app got this error.`
  return 'The mail arrived in full, then the server answered with an error. Your app got this error, not “250 OK”.'
})

const talk = computed(() => {
  const i = info.value
  if (!i || !main.value) return []
  const refused = props.payload.rejected_recipients?.[0]?.email
  return smtpTalk({
    stage: i.stage,
    action: main.value.action,
    reply: i.reply,
    from: props.payload.from?.[0]?.email,
    to: i.stage === 'rcpt' ? refused : props.payload.to?.[0]?.email,
    short: true
  })
})

const ruleLink = computed(() => ({ path: SMTP_RULES_PATH, query: { rule: info.value?.ruleId } }))
const fromMail = computed(() => mailRuleLink(mailRuleSeed(props.uuid, props.payload, props.project)))
const refusedList = computed(() => props.payload.rejected_recipients ?? [])
</script>

<template>
  <section
    v-if="info"
    class="smtp-reply"
    aria-labelledby="smtp-reply-title"
    data-test="smtp-server-reply"
  >
    <div class="smtp-reply__head">
      <h3
        id="smtp-reply-title"
        class="smtp-reply__title"
      >
        Server reply
      </h3>
      <SmtpRejectLabel
        :kind="info.kind"
        :label="info.label"
      />
      <p class="smtp-reply__summary">
        {{ summary }}
      </p>
      <span class="smtp-reply__actions">
        <RouterLink
          v-if="info.ruleId"
          :to="ruleLink"
          class="smtp-reply__btn"
        >Open in Rules tab</RouterLink>
        <RouterLink
          :to="fromMail"
          class="smtp-reply__btn smtp-reply__btn--primary"
          data-test="smtp-rule-from-mail"
        >Make rule from this mail</RouterLink>
      </span>
    </div>

    <div class="smtp-reply__cols">
      <div class="smtp-reply__col">
        <h4 class="smtp-reply__label">
          Reply
        </h4>
        <p
          v-if="info.reply"
          class="smtp-reply__code"
        >
          {{ info.reply }}
        </p>
        <p
          v-else
          class="smtp-reply__code smtp-reply__code--drop"
        >
          connection closed, no reply
        </p>
        <p class="smtp-reply__muted">
          {{ info.reply ? codeMeaning(main?.code) : 'Your app saw the connection break in the middle of sending.' }}
        </p>
        <ul
          v-if="refusedList.length"
          class="smtp-reply__refused"
        >
          <li
            v-for="r in refusedList"
            :key="r.email"
          >
            <s>{{ r.email }}</s> · {{ r.code }} {{ STAGE_SHORT[r.stage] }}
          </li>
        </ul>
      </div>
      <div class="smtp-reply__col">
        <h4 class="smtp-reply__label">
          Rule
        </h4>
        <RouterLink
          v-if="info.ruleId"
          :to="ruleLink"
          class="smtp-reply__rule"
        >
          {{ info.ruleName || 'no name' }}
        </RouterLink>
        <p class="smtp-reply__muted">
          stage {{ STAGE_SHORT[info.stage] }}<template v-if="info.ruleId.startsWith('config-')">
            · yaml
          </template>
        </p>
      </div>
      <div class="smtp-reply__col smtp-reply__col--talk">
        <h4 class="smtp-reply__label">
          SMTP talk
        </h4>
        <SmtpTalk :lines="talk" />
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.smtp-reply {
  @apply flex flex-col rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800;
}

.smtp-reply__head {
  @apply flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 border-b border-gray-200 dark:border-gray-700;
}

.smtp-reply__title {
  @apply text-2xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300;
}

.smtp-reply__summary {
  @apply flex-1 min-w-[12rem] text-xs text-gray-700 dark:text-gray-200;
}

.smtp-reply__actions {
  @apply flex flex-wrap gap-2;
}

.smtp-reply__btn {
  @apply inline-flex items-center h-8 px-3 rounded text-xs font-medium whitespace-nowrap;
  @apply border border-gray-300 dark:border-gray-600 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200;
  @apply hover:bg-gray-200 dark:hover:bg-gray-700;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;

  @media (max-width: 639px) {
    @apply h-11;
  }
}

.smtp-reply__btn--primary {
  @apply bg-blue-600 border-blue-600 text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white;
}

.smtp-reply__cols {
  @apply grid gap-4 p-3;
  grid-template-columns: minmax(0, 1fr);

  @media (min-width: 1024px) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr);
  }
}

.smtp-reply__col {
  @apply flex flex-col gap-1 min-w-0;
}

.smtp-reply__label {
  @apply text-2xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400;
}

.smtp-reply__code {
  @apply font-mono text-base font-semibold text-rose-700 dark:text-rose-300;
  font-variant-ligatures: none;
}

.smtp-reply__code--drop {
  @apply text-violet-700 dark:text-violet-300;
}

.smtp-reply__muted {
  @apply text-xs text-gray-500 dark:text-gray-400;
}

.smtp-reply__refused {
  @apply mt-1 text-xs font-mono text-gray-700 dark:text-gray-200;
}

.smtp-reply__rule {
  @apply text-sm font-medium text-blue-700 dark:text-blue-300 hover:underline;
}
</style>
