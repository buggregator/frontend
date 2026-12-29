<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventNote, EventTag, EventView, type EventSection } from '@/shared/ui'
import { labelTone } from '../../lib'
import type { PluginPayload } from '../../types'
import { PluginBlockCard } from '../plugin-block'
import PluginRequestCard from './plugin-request.vue'

type Props = {
  event: NormalizedEvent<PluginPayload>
}

const props = defineProps<Props>()

const blocks = computed(() => props.event.payload.blocks ?? [])

const sections = computed<EventSection[]>(() => {
  const { request } = props.event.payload
  const parts: EventSection[] = blocks.value.map((block, i) => ({
    id: `block-${i}`,
    label: block.title || block.type,
    component: PluginBlockCard,
    props: { block },
    place: 'main'
  }))
  if (request) {
    parts.push({
      id: 'request',
      label: 'Request as sent',
      component: PluginRequestCard,
      props: { request },
      place: 'main'
    })
  }
  return parts
})
</script>

<template>
  <EventView
    :type="event.type"
    :title="event.payload.title"
    :date="event.date"
    :sections="sections"
    stacked
  >
    <template
      v-if="!blocks.length"
      #note
    >
      <EventNote
        class="plugin-page__note"
        data-test="plugin-empty"
      >
        The plugin «{{ event.payload.plugin }}» put nothing on the card but its title.
      </EventNote>
    </template>

    <template #facts>
      <EventTag
        v-for="(label, i) in event.payload.labels"
        :key="i"
        :tone="labelTone(label)"
        wrap
        data-test="plugin-label"
      >
        {{ label.text }}
      </EventTag>
      <EventTag data-test="plugin-name">
        plugin {{ event.payload.plugin }}
      </EventTag>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.plugin-page__note {
  margin-bottom: 14px;
}
</style>
