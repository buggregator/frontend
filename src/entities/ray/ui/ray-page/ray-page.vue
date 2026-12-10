<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { TableBase, TableBaseRow, EventDetailLayout, EventDetailSection } from '@/shared/ui'
import type { RayDump, RayDumpMeta } from '../../types'
import { RayPayloads } from '../ray-payloads'

type Props = {
  event: NormalizedEvent<RayDump, RayDumpMeta>
}

const props = defineProps<Props>()

const title = computed(() => {
  const type = String(props.event.payload.payloads[0]?.type || 'Unknown type').replace(/_/g, ' ')
  return type[0].toUpperCase() + type.slice(1)
})
</script>

<template>
  <EventDetailLayout
    :title="title"
    :date="event.date"
  >
    <EventDetailSection>
      <RayPayloads :payloads="event.payload.payloads" />
    </EventDetailSection>

    <EventDetailSection title="Origin">
      <TableBase>
        <TableBaseRow
          v-for="(value, name) in event.payload.payloads[0].origin"
          :key="name"
          :title="String(name)"
        >
          {{ value }}
        </TableBaseRow>
      </TableBase>
    </EventDetailSection>

    <EventDetailSection title="Meta">
      <TableBase>
        <TableBaseRow
          v-for="(value, name) in event.payload.meta"
          :key="name"
          :title="String(name)"
        >
          {{ value }}
        </TableBaseRow>
      </TableBase>
    </EventDetailSection>
  </EventDetailLayout>
</template>
