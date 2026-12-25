<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { PreviewCard } from '@/shared/ui'
import { raySummary } from '../../lib/ray-summary'
import { rayTitle } from '../../lib/ray-title'
import type { RayDump, RayDumpMeta } from '../../types'
import { RayPayloads } from '../ray-payloads'

type Props = {
  event: NormalizedEvent<RayDump, RayDumpMeta>
}

const props = defineProps<Props>()

const name = computed(() => rayTitle(props.event.payload.payloads ?? []))
const summary = computed(() => raySummary(props.event.payload).title)
</script>

<template>
  <PreviewCard
    :event="event"
    :summary="summary"
  >
    <RayPayloads
      class="ray-preview__payloads"
      :payloads="event.payload.payloads"
    />
    <template #facts>
      <!-- A narrow card hides the labels at its top. -->
      <b class="ray-preview__name">{{ name }}</b>
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.ray-preview__payloads {
  margin-top: 4px;

  :deep(.ray-table) {
    max-width: 520px;
  }
}

.ray-preview__name {
  display: none;
}

@container card (max-width: 640px) {
  .ray-preview__name {
    display: inline;
  }
}
</style>
