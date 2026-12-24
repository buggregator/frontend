<script lang="ts" setup>
import { IconSvg, type IconName } from '@/shared/ui'
import type { SmtpRejectKind } from '../../lib/smtp-reject'

// The mark of a mail an SMTP mock rule answered (#531): icon and text, so it
// reads without colour. Rejected = rose, partly rejected = amber, dropped = violet.
type Props = {
  kind: SmtpRejectKind | 'accepted'
  label: string
}

defineProps<Props>()

const ICONS: Record<Props['kind'], IconName> = {
  rejected: 'blocked',
  partial: 'circle-half',
  dropped: 'plug-off',
  accepted: 'check'
}
</script>

<template>
  <span
    class="smtp-reject-label"
    :class="`smtp-reject-label--${kind}`"
    data-test="smtp-reject-label"
  >
    <IconSvg
      :name="ICONS[kind]"
      size="sm"
    />
    {{ label }}
  </span>
</template>

<style lang="scss" scoped>
.smtp-reject-label {
  @apply inline-flex items-center gap-1 px-1.5;
  height: var(--tag-h, 22px);
  border-width: var(--tag-edge, 1px);
  border-radius: var(--tag-r, 3px);
  @apply text-xs whitespace-nowrap shrink-0;
  font-size: var(--tag-size, 0.75rem);
  font-weight: var(--tag-weight, 600);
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
