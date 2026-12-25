<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { findCode, findHit, useShowMore } from '@/shared/lib/message-text'
import { useEventsStore } from '@/shared/stores'
import { type NormalizedEvent, RouteName } from '@/shared/types'
import { HighlightText } from '@/shared/ui'
import { CodeCopy, MessageFrame, MessageText } from '@/shared/ui/message-text'
import { letterPeople, letterText, letterTitle, noTextNote } from '../../lib/mail-letter'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import type { SMTP, SmtpMeta } from '../../types'
import SmtpRejectNote from '../smtp-reject-note/smtp-reject-note.vue'
import MailFiles from './mail-files.vue'
import MailHead from './mail-head.vue'
import MailInvite from './mail-invite.vue'

// A mail on its card, as a sheet of paper (#12728): who writes to whom, the
// project's stamp, the subject, the beginning of the text.
const props = defineProps<{ event: NormalizedEvent<SMTP, SmtpMeta> }>()

const payload = computed(() => props.event.payload)
const title = computed(() => letterTitle(payload.value))
const text = computed(() => letterText(payload.value))
const note = computed(() => (text.value || payload.value.calendar ? '' : noTextNote(payload.value)))
const code = computed(() => findCode(`${title.value}\n${text.value}`, { isMail: true })?.value ?? '')

// SMTP mock rules (#531): a mail a rule answered has a rubber mark in place of
// the stamp, and the reply the server sent beside the sheet.
const reject = computed(() => smtpRejectInfo(payload.value))
const refused = computed(() => (payload.value.rejected_recipients ?? []).map((r) => r.email))

const sheet = ref<HTMLElement | null>(null)
const { isOpen, isCut, room, toggle } = useShowMore(() => props.event.id, sheet)

const link = computed(() => ({ name: RouteName.EventPage, params: { type: props.event.type, id: props.event.id } }))

// The search looks further into the mail than the card shows.
const { searchQuery } = storeToRefs(useEventsStore())
const shown = computed(() => {
  const { from, to, attachments, calendar } = payload.value
  const people = [...(from ?? []), ...(to ?? [])].flatMap((one) => [one?.name, one?.email])
  const answer = [...refused.value, reject.value?.reply, reject.value?.ruleName]
  return [...people, title.value, text.value, ...(attachments?.names ?? []).slice(0, 2), calendar?.summary, ...answer].filter(Boolean)
})
const isFoundFurther = computed(() => {
  const isIn = (one: string | undefined) => !!findHit(one ?? '', searchQuery.value)
  return isIn(props.event.meta?.searchText) && !shown.value.some(isIn)
})
</script>

<template>
  <MessageFrame
    :has-more="isCut || isOpen"
    :is-open="isOpen"
    @toggle="toggle"
  >
    <div
      ref="sheet"
      class="mail-letter"
      :class="{ 'mail-letter--open': isOpen, 'mail-letter--cut': isCut }"
      :style="{ '--room': room }"
      data-test="mail-letter"
    >
      <MailHead
        :from="letterPeople(payload.from)"
        :to="letterPeople(payload.to)"
        :project="event.meta?.project ?? 'default'"
        :reject="reject"
      />
      <h2 class="mail-letter__title">
        <RouterLink :to="link">
          <HighlightText :text="title" />
        </RouterLink>
      </h2>
      <MailInvite
        v-if="payload.calendar"
        :calendar="payload.calendar"
      />
      <div
        v-if="text"
        class="mail-letter__text"
      >
        <MessageText
          :text="text"
          :code="code"
        />
      </div>
      <p
        v-else-if="note"
        class="mail-letter__none"
      >
        {{ note }}
      </p>
    </div>

    <template #side>
      <CodeCopy
        v-if="code"
        :code="code"
      />
      <SmtpRejectNote
        v-if="reject"
        :info="reject"
        :refused="refused"
      />
      <MailFiles
        v-if="payload.attachments?.count"
        :count="payload.attachments.count"
        :names="payload.attachments.names ?? []"
      />
      <RouterLink
        v-if="isFoundFurther"
        :to="link"
        class="mail-letter__further"
      >
        Found further in the letter
      </RouterLink>
    </template>
  </MessageFrame>
</template>

<style lang="scss" scoped>
.mail-letter {
  --paper: var(--card);

  max-height: max(214px, var(--room));
  padding: 11px 16px 13px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--paper);
  box-shadow:
    inset 0 0 0 1px var(--line),
    0 3px 8px -3px rgb(0 0 0 / 22%);

  .dark & {
    --paper: var(--edge);
  }
}

.mail-letter--cut {
  border-radius: 3px 3px 0 0;
  mask: linear-gradient(#000 calc(100% - 46px), transparent);
}

.mail-letter--open {
  max-height: none;
}

.mail-letter__title {
  display: -webkit-box;
  overflow: hidden;
  margin-top: 8px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.4;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;

  a:hover {
    color: var(--link);
  }
}

.mail-letter__text,
.mail-letter__none {
  margin-top: 3px;
  color: var(--text-2);
  font-size: 13.5px;
  line-height: 20px;
}

.mail-letter__none {
  font-style: italic;
}

.mail-letter__further {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

@container card (max-width: 700px) {
  .mail-letter:not(.mail-letter--open) {
    max-height: max(208px, var(--room));
  }

  .mail-letter {
    padding: 10px 13px 12px;
  }
}
</style>
