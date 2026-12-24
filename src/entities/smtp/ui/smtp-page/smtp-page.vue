<script lang="ts" setup>
import moment from 'moment'
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import type { NormalizedEvent } from '@/shared/types'
import { AppButton, EventTag, EventView, IconSvg } from '@/shared/ui'
import { answerText, answerTitle } from '../../lib/mail-answer'
import { formatText } from '../../lib/mail-text'
import { listBadges } from '../../lib/smtp-parts'
import { mailRuleLink, mailRuleSeed } from '../../lib/smtp-rule-from-mail'
import type { SMTP, SMTPUser } from '../../types'
import { SmtpRejectLabel } from '../smtp-reject-label'
import { SmtpRelease } from '../smtp-release'
import { useSmtpSections } from './use-smtp-sections'

type Props = {
  event: NormalizedEvent<SMTP>
}

const props = defineProps<Props>()

const { sections, files, reject } = useSmtpSections(() => props.event)
const { formatFileSize } = useFormats()

const payload = computed(() => props.event.payload)
const recipient = computed(
  () => payload.value.to?.[0]?.email || payload.value.rejected_recipients?.[0]?.email
)
const title = computed(() => {
  if (payload.value.subject) return payload.value.subject
  return payload.value.attempt ? `Attempt to ${recipient.value || 'send'}` : 'No subject'
})

const who = (list?: SMTPUser[]) =>
  (list ?? []).map((u) => (u.name ? `${u.name} <${u.email}>` : u.email)).join(', ')
const from = computed(() => who(payload.value.from) || 'Unknown')
const to = computed(() => who(payload.value.to) || recipient.value || '')
const cc = computed(() => who(payload.value.cc))

const badges = computed(() => listBadges(payload.value))
const facts = computed(() =>
  [
    formatFileSize(payload.value.raw?.length ?? 0),
    files.value.length ? `${files.value.length} ${files.value.length === 1 ? 'file' : 'files'}` : '',
    formatText(payload.value)
  ].filter(Boolean)
)
const time = computed(() => moment(props.event.date).format('DD.MM.YYYY HH:mm:ss'))
const ruleFromMail = computed(() => mailRuleLink(mailRuleSeed(props.event.id, payload.value)))
</script>

<template>
  <EventView
    :type="event.type"
    :title="title"
    :sections="sections"
    tabs-label="Email body"
  >
    <template
      v-if="reject"
      #note
    >
      <div
        class="mail-note"
        :class="{ 'mail-note--part': reject.kind === 'partial' }"
        data-test="smtp-refused-note"
      >
        <IconSvg
          name="blocked"
          size="sm"
          class="mail-note__icon"
        />
        <p>
          <b>{{ answerTitle(reject) }}</b> {{ answerText(reject) }}
        </p>
      </div>
    </template>

    <template #subtitle>
      <p class="mail-who">
        {{ from }}
        <IconSvg
          name="arrow-right"
          size="xs"
          class="mail-who__arrow"
        /><span class="sr-only">to</span>
        {{ cc ? `${to}, Cc ${cc}` : to }}
      </p>
    </template>

    <template #facts>
      <SmtpRejectLabel
        v-if="reject"
        :kind="reject.kind"
        :label="reject.label"
      />
      <EventTag
        v-for="badge in badges"
        :key="badge"
        tone="info"
        data-test="smtp-part-badge"
      >
        {{ badge }}
      </EventTag>
      <EventTag
        v-for="fact in facts"
        :key="fact"
      >
        {{ fact }}
      </EventTag>
      <time class="mail-time">{{ time }}</time>
    </template>

    <template #actions>
      <SmtpRelease
        v-if="!event.payload.attempt"
        :event-id="event.id"
      />
      <AppButton
        :to="ruleFromMail"
        variant="quiet"
        icon="filter"
        data-test="smtp-rule-from-mail"
      >
        Make rule from this mail
      </AppButton>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.mail-note {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
  padding: 9px 12px;
  border-radius: 6px;
  background: var(--err-bg);
  font-size: 13px;
}

.mail-note__icon {
  flex: none;
  margin-top: 3px;
  color: var(--err);
}

.mail-note--part {
  background: var(--warn-bg);

  .mail-note__icon {
    color: var(--warn);
  }
}

.mail-who {
  margin-top: 3px;
  color: var(--text-2);
  font-size: 13.5px;
  overflow-wrap: anywhere;
}

.mail-who__arrow {
  display: inline-block;
  color: var(--text-3);
  vertical-align: -1px;
}

.mail-time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
