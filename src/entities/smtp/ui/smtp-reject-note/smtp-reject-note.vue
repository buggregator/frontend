<script lang="ts" setup>
import { computed } from 'vue'
import type { SmtpRejectInfo } from '../../lib/smtp-reject'
import { stageInfo } from '../../lib/smtp-rule'

// The feed card's line under a mail an SMTP rule answered (#531): what
// happened, the refused addresses, the reply the server sent and the rule.
const props = defineProps<{ info: SmtpRejectInfo; refused: string[] }>()

const lead = computed(() => {
  const r = props.info
  if (r.kind === 'dropped') return `Connection closed at ${stageInfo(r.stage).label}, the app got no reply`
  if (r.kind === 'partial') return 'Delivered to the others; refused:'
  return r.attempt ? `Refused before DATA, at ${stageInfo(r.stage).label}:` : 'Mail received in full, then refused:'
})
</script>

<template>
  <p
    class="smtp-note"
    data-test="smtp-reject-reply"
  >
    <span>{{ lead }}</span>
    <template v-if="info.kind === 'partial'">
      <s
        v-for="email in refused"
        :key="email"
        class="smtp-note__refused"
      >{{ email }}</s>
    </template>
    <code
      v-if="info.reply"
      class="smtp-note__code"
    >{{ info.reply }}</code>
    <span
      v-if="info.ruleId"
      class="smtp-note__rule"
    >· rule {{ info.ruleName || 'no name' }}</span>
  </p>
</template>

<style lang="scss" scoped>
.smtp-note {
  @apply flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mb-1.5 text-xs text-gray-600 dark:text-gray-300;
}

.smtp-note__refused {
  @apply font-mono text-rose-700 dark:text-rose-300;
}

.smtp-note__code {
  @apply font-mono font-semibold text-gray-900 dark:text-gray-100;
  font-variant-ligatures: none;
}

.smtp-note__rule {
  @apply text-gray-500 dark:text-gray-400;
}
</style>
