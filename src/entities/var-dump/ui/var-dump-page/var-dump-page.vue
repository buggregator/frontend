<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView } from '@/shared/ui'
import type { VarDump } from '../../types'
import VarDumpSource from '../var-dump-source.vue'
import { useVarDumpSections } from './use-var-dump-sections'

type Props = {
  event: NormalizedEvent<VarDump>
}

const props = defineProps<Props>()

const { sections, value, label, source, context } = useVarDumpSections(() => props.event)

const type = computed(() => value.value.type[0].toUpperCase() + value.value.type.slice(1))
const from = computed(() => {
  const { request, cli } = context.value ?? {}
  if (request) return [request.method, request.uri].filter(Boolean).join(' ')
  return cli ? 'command line' : ''
})
</script>

<template>
  <EventView
    :type="event.type"
    :title="label || type"
    :date="event.date"
    :sections="sections"
    stacked
  >
    <template #facts>
      <EventTag v-if="label">
        {{ type }}
      </EventTag>
      <EventTag
        v-if="source"
        wrap
      >
        <VarDumpSource :source="source" />
      </EventTag>
      <EventTag
        v-if="from"
        wrap
      >
        {{ from }}
      </EventTag>
    </template>
  </EventView>
</template>
