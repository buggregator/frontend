<script lang="ts" setup>
import type { SmtpTalkLine } from '../../lib/smtp-reject'

// A short SMTP dialogue (#531): C: what the app sent, S: what the server
// answered; the rule's reply is marked.
defineProps<{ lines: SmtpTalkLine[]; label?: string }>()
</script>

<template>
  <ol
    class="smtp-talk"
    :aria-label="label || 'SMTP dialogue'"
    data-test="smtp-talk"
  >
    <li
      v-for="(line, i) in lines"
      :key="i"
      class="smtp-talk__line"
      :class="{ 'smtp-talk__line--hit': line.hit, 'smtp-talk__line--server': line.who === 'S' }"
    >
      <span class="smtp-talk__who">{{ line.who }}:</span>
      <span class="smtp-talk__text">{{ line.text }}</span>
      <span
        v-if="line.hit"
        class="sr-only"
      >(the rule’s reply)</span>
    </li>
  </ol>
</template>

<style lang="scss" scoped>
.smtp-talk {
  @apply flex flex-col gap-0.5 p-2 rounded font-mono text-xs overflow-x-auto;
  @apply bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300;
  font-variant-ligatures: none;
  font-feature-settings: 'calt' 0;
}

.smtp-talk__line {
  @apply flex gap-1.5 whitespace-pre;
}

.smtp-talk__who {
  @apply text-gray-500 dark:text-gray-400 shrink-0;
}

.smtp-talk__line--server .smtp-talk__text {
  @apply text-gray-600 dark:text-gray-400;
}

.smtp-talk__line--hit {
  @apply self-start px-1 -mx-1 rounded bg-rose-50 dark:bg-rose-500/[.12];

  .smtp-talk__text,
  .smtp-talk__who {
    @apply text-rose-700 dark:text-rose-300 font-semibold;
  }
}
</style>
