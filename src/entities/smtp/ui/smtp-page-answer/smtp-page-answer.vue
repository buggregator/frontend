<script lang="ts" setup>
import { computed } from 'vue'
import { SectionCard } from '@/shared/ui'
import { answerTalk } from '../../lib/mail-answer'
import { smtpRejectInfo } from '../../lib/smtp-reject'
import { codeMeaning } from '../../lib/smtp-rule'
import { STAGE_SHORT } from '../../lib/smtp-stages'
import type { SMTP } from '../../types'
import { SmtpTalk } from '../smtp-talk'

// What the rule answered instead of «250 OK», and how the talk went (#531).
const props = defineProps<{ payload: SMTP }>()

const info = computed(() => smtpRejectInfo(props.payload))
const refused = computed(() => props.payload.rejected_recipients ?? [])
const code = computed(() => (props.payload.rejected ?? refused.value[0])?.code)
const talk = computed(() => answerTalk(props.payload))
</script>

<template>
  <div
    v-if="info"
    class="grid gap-3"
    data-test="smtp-server-reply"
  >
    <SectionCard title="What the server answered">
      <p class="mail-answer__reply">
        {{ info.reply || 'Connection closed, no reply' }}
      </p>
      <p class="mail-answer__soft">
        {{ info.reply ? codeMeaning(code) : 'Your app saw the connection break in the middle of sending.' }}
      </p>
      <ul
        v-if="refused.length"
        class="mail-answer__refused"
      >
        <li
          v-for="r in refused"
          :key="r.email"
        >
          <s>{{ r.email }}</s> {{ r.code }} {{ STAGE_SHORT[r.stage] }}
        </li>
      </ul>
    </SectionCard>
    <SectionCard title="The talk">
      <SmtpTalk :lines="talk" />
    </SectionCard>
  </div>
</template>

<style lang="scss" scoped>
.mail-answer__reply {
  @apply font-mono;

  color: var(--err);
  font-size: 17px;
  font-weight: 500;
  font-variant-ligatures: none;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.mail-answer__soft {
  color: var(--text-2);
  font-size: 13px;
}

.mail-answer__refused {
  @apply font-mono;

  margin-top: 6px;
  font-size: 12px;
}
</style>
