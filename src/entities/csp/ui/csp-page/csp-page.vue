<script lang="ts" setup>
import { computed } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView, type EventSection } from '@/shared/ui'
import { reportTitle } from '../../lib/csp-report'
import type { CspPayload } from '../../types'
import { CspReportCard } from '../csp-report-card'

type Props = {
  event: NormalizedEvent<CspPayload>
}

const props = defineProps<Props>()

const reports = computed(() => props.event.payload.reports ?? [])
const title = computed(() =>
  reports.value.length === 1 ? reportTitle(reports.value[0]) : `${reports.value.length} browser reports`
)
const format = computed(() =>
  props.event.payload.format === 'reports+json' ? 'Reporting API' : 'report-uri (csp-report)'
)
const time = computed(() => (props.event.date ? formatDate(props.event.date) : ''))

const sections = computed<EventSection[]>(() =>
  reports.value.map((report, i) => ({
    id: `report-${i}`,
    label: reportTitle(report),
    component: CspReportCard,
    props: { report },
    place: 'top'
  }))
)
</script>

<template>
  <EventView
    :type="event.type"
    :title="title"
    :sections="sections"
  >
    <template #facts>
      <EventTag>{{ format }}</EventTag>
      <time
        v-if="time"
        class="csp-page__time"
      >{{ time }}</time>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.csp-page__time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
