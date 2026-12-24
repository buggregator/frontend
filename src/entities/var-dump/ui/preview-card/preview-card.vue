<script lang="ts" setup>
import type { NormalizedEvent } from '@/shared/types'
import { PreviewCard, SectionCard, ValueDump } from '@/shared/ui'
import { useDump } from '../../lib/use-dump'
import type { VarDump } from '../../types'
import VarDumpSource from '../var-dump-source.vue'

type Props = {
  event: NormalizedEvent<VarDump>
}

const props = defineProps<Props>()

const { value, label, source } = useDump(() => props.event)
</script>

<template>
  <PreviewCard
    :event="event"
    :title="label"
  >
    <SectionCard
      flush
      class="vd-card"
    >
      <ValueDump v-bind="value" />
    </SectionCard>

    <template
      v-if="source"
      #facts
    >
      <VarDumpSource :source="source" />
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.vd-card {
  margin-top: 4px;
}
</style>
