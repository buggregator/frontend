<script lang="ts" setup>
import type { SmtpRejectKind } from '../../lib/smtp-reject'

// The mark of a mail an SMTP mock rule answered (#531): icon and text, so it
// reads without colour. Rejected = rose, partly rejected = amber, dropped = violet.
type Props = {
  kind: SmtpRejectKind | 'accepted'
  label: string
}

defineProps<Props>()

const ICONS: Record<Props['kind'], string> = {
  rejected: '⊘',
  partial: '◐',
  dropped: '⨯',
  accepted: '✓'
}
</script>

<template>
  <span
    class="smtp-reject-label"
    :class="`smtp-reject-label--${kind}`"
    data-test="smtp-reject-label"
  >
    <span
      class="smtp-reject-label__icon"
      aria-hidden="true"
    >{{ ICONS[kind] }}</span>
    {{ label }}
  </span>
</template>

<style lang="scss" scoped>
.smtp-reject-label {
  @apply inline-flex items-center gap-1 h-[22px] px-1.5 rounded-[3px] border;
  @apply text-xs font-semibold whitespace-nowrap shrink-0;
}

.smtp-reject-label__icon {
  @apply text-[13px] leading-none;
}

.smtp-reject-label--rejected {
  @apply text-rose-700 bg-rose-50 border-rose-200;
  @apply dark:text-rose-300 dark:bg-rose-500/[.12] dark:border-rose-500/30;
}

.smtp-reject-label--partial {
  @apply text-amber-700 bg-amber-50 border-amber-200;
  @apply dark:text-amber-300 dark:bg-amber-500/[.12] dark:border-amber-500/30;
}

.smtp-reject-label--dropped {
  @apply text-violet-700 bg-violet-50 border-violet-200;
  @apply dark:text-violet-300 dark:bg-violet-500/[.14] dark:border-violet-500/30;
}

.smtp-reject-label--accepted {
  @apply text-green-700 bg-green-50 border-green-200;
  @apply dark:text-green-300 dark:bg-green-500/10 dark:border-green-500/30;
}
</style>
