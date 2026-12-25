<script lang="ts" setup>
import { computed } from 'vue'
import { EventTag, type TagTone } from '@/shared/ui'
import {
  CRON_STATUS,
  type CronDisplayStatus,
  type CronStatusMeta,
  type CronTone
} from '../../lib/crons'

// A status as a label (design #12459). `meta` shows a status of another kind
// in the same look (queue jobs, #6713).
const props = defineProps<{ status: CronDisplayStatus | string; meta?: CronStatusMeta }>()

const TONES: Record<CronTone, TagTone | undefined> = {
  ok: 'ok',
  err: 'err',
  miss: 'warn',
  run: 'info',
  wait: undefined
}
const meta = computed(
  () => props.meta ?? CRON_STATUS[props.status as CronDisplayStatus] ?? CRON_STATUS.unknown
)
</script>

<template>
  <EventTag
    class="cron-status"
    :tone="TONES[meta.tone]"
    :title="meta.hint"
    :data-status="status"
  >
    {{ meta.label }}
  </EventTag>
</template>
