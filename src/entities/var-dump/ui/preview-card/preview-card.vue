<script lang="ts" setup>
import type { NormalizedEvent } from '@/shared/types'
import { PreviewCard, SectionCard, ValueDump } from '@/shared/ui'
import { useDump } from '../../lib/use-dump'
import { varDumpSummary } from '../../lib/var-dump-summary'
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
    :summary="varDumpSummary(event.payload).title"
  >
    <SectionCard
      flush
      class="vd-card"
    >
      <ValueDump v-bind="value" />
    </SectionCard>

    <template
      v-if="source || value.type !== 'string'"
      #facts
    >
      <!-- A narrow card hides the labels at its top. -->
      <b
        v-if="value.type !== 'string'"
        class="vd-card__type"
        data-test="var-dump-card-type"
      >{{ value.type }}</b>
      <VarDumpSource
        v-if="source"
        :source="source"
      />
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.vd-card {
  margin-top: 4px;
}

.vd-card__type {
  display: none;
}

@container card (max-width: 640px) {
  .vd-card__type {
    display: inline;
  }
}
</style>
