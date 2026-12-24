<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, PreviewCard } from '@/shared/ui'
import { pageText, reportTitle } from '../../lib/csp-report'
import type { CspPayload } from '../../types'

type Props = {
  event: NormalizedEvent<CspPayload>
}

const props = defineProps<Props>()

const SHOWN = 3

const reports = computed(() => props.event.payload.reports ?? [])
const others = computed(() => reports.value.slice(1, SHOWN))
const more = computed(() => Math.max(0, reports.value.length - SHOWN))
const where = computed(() => {
  const { url, line } = reports.value[0] ?? {}
  return url ? `on ${pageText(url)}${line ? `, line ${line}` : ''}` : ''
})
</script>

<template>
  <PreviewCard
    :event="event"
    :title="reports.length ? reportTitle(reports[0]) : 'No reports'"
    :subtitle="where"
  >
    <ul
      v-if="others.length"
      class="csp-card__others"
      data-test="csp-card-others"
    >
      <li
        v-for="(report, i) in others"
        :key="i"
      >
        <HighlightText :text="reportTitle(report)" />
      </li>
      <li
        v-if="more"
        class="csp-card__more"
      >
        and {{ more }} more
      </li>
    </ul>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.csp-card__others {
  margin-top: 5px;
  overflow-wrap: anywhere;
}

.csp-card__more {
  color: var(--text-2);
}
</style>
