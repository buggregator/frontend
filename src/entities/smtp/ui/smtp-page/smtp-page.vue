<script lang="ts" setup>
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import type { NormalizedEvent } from '@/shared/types'
import { AppButton, EventNote, EventTag, EventView, IconSvg } from '@/shared/ui'
import { answerText, answerTitle } from '../../lib/mail-answer'
import { formatText, peopleText } from '../../lib/mail-text'
import { listBadges } from '../../lib/smtp-parts'
import { mailRuleLink, mailRuleSeed } from '../../lib/smtp-rule-from-mail'
import type { SMTP } from '../../types'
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

const from = computed(() => peopleText(payload.value.from) || 'Unknown')
const to = computed(() => peopleText(payload.value.to) || recipient.value || '')
const cc = computed(() => peopleText(payload.value.cc))

const badges = computed(() => listBadges(payload.value))
const facts = computed(() =>
  [
    payload.value.attempt ? '' : formatFileSize(payload.value.raw?.length ?? 0),
    files.value.length ? plainCountOf(files.value.length, 'file') : '',
    formatText(payload.value)
  ].filter(Boolean)
)
const ruleFromMail = computed(() => mailRuleLink(mailRuleSeed(props.event.id, payload.value)))
</script>

<template>
  <EventView
    :type="event.type"
    :title="title"
    :date="event.date"
    :sections="sections"
    tabs-label="Email body"
  >
    <template
      v-if="reject"
      #note
    >
      <EventNote
        class="mail-note"
        icon="blocked"
        :tone="reject.kind === 'partial' ? 'warn' : 'err'"
        data-test="smtp-refused-note"
      >
        <b>{{ answerTitle(reject) }}</b> {{ answerText(reject) }}
      </EventNote>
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
        Make a rule
      </AppButton>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.mail-note {
  margin-bottom: 16px;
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
</style>
