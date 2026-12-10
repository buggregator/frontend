<script lang="ts" setup>
import type { NormalizedEvent } from '@/shared/types'
import { PreviewCard } from '@/shared/ui'
import type { RayDump, RayDumpMeta } from '../../types'
import { RayPayloads } from '../ray-payloads'

type Props = {
  event: NormalizedEvent<RayDump, RayDumpMeta>
}

const props = defineProps<Props>()
</script>

<template>
  <PreviewCard
    class="ray-preview"
    :event="props.event"
  >
    <RayPayloads
      class="ray-preview__payloads"
      :payloads="event.payload.payloads"
    />
  </PreviewCard>
</template>

<style lang="scss" scoped>
.ray-preview__payloads {
  @apply text-xs;
}
</style>
