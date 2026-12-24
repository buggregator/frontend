<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView } from '@/shared/ui'
import { rayTitle } from '../../lib/ray-title'
import type { RayDump, RayDumpMeta } from '../../types'
import { useRaySections } from './use-ray-sections'

type Props = {
  event: NormalizedEvent<RayDump, RayDumpMeta>
}

const props = defineProps<Props>()

const { sections } = useRaySections(() => props.event)
const title = computed(() => rayTitle(props.event.payload.payloads ?? []))
const tags = computed(() => props.event.labels.map(String).filter((label) => label !== title.value))
</script>

<template>
  <EventView
    :type="event.type"
    :title="title"
    :date="event.date"
    :sections="sections"
    stacked
  >
    <template #facts>
      <EventTag
        v-for="tag in tags"
        :key="tag"
      >
        {{ tag }}
      </EventTag>
    </template>
  </EventView>
</template>
