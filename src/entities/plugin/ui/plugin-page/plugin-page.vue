<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventNote, EventTag, EventView, type EventSection } from '@/shared/ui'
import { labelTone } from '../../lib'
import type { PluginPayload } from '../../types'
import { PluginBlockCard } from '../plugin-block'
import PluginFailed from './plugin-failed.vue'
import PluginMessageCard from './plugin-message.vue'
import PluginRequestCard from './plugin-request.vue'

type Props = {
  event: NormalizedEvent<PluginPayload>
}

const props = defineProps<Props>()

// The blocks of a failed message say what the note and the message below say.
const blocks = computed(() => (props.event.payload.error ? [] : (props.event.payload.blocks ?? [])))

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
    const isMessage = request.method === 'TCP'
    parts.push({
      id: 'request',
      label: isMessage ? 'Message as sent' : 'Request as sent',
      component: isMessage ? PluginMessageCard : PluginRequestCard,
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
      <PluginFailed
        v-if="event.payload.error"
        class="plugin-page__note"
        :plugin="event.payload.plugin"
        :error="event.payload.error"
        :event-id="String(event.id)"
      />
      <EventNote
        v-else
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
