<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { ALL_EVENT_TYPES, PAGES_SETTINGS } from '@/shared/constants'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { type PageEventTypes } from '@/shared/types'
import { IconSvg } from '@/shared/ui'
import { SetupHelpButton, hasSetupHelp } from '../setup-guide'

const { events, lockedIds } = useEvents()
const eventsStore = useEventsStore()
const { activeProjectKey } = storeToRefs(eventsStore)

type Props = {
  type: PageEventTypes
  title: string
}

// The actions of a feed page, for its frame's #controls.
const props = defineProps<Props>()

// Clear cannot be undone, so it always asks first. No count: the server holds
// more events than the browser has loaded, and pinned ones are kept.
const clearMessage = computed(() => {
  const what = props.type === ALL_EVENT_TYPES ? 'events' : `${props.title} events`
  const favorites = lockedIds.items.value.length > 0 ? ' Events in favorites stay.' : ''

  const where = activeProjectKey.value ? 'this project' : 'every project'

  return `Delete all ${what} in ${where}? This cannot be undone.${favorites}`
})

const clearEvents = () => {
  if (!window.confirm(clearMessage.value)) {
    return undefined
  }

  if (props.type === ALL_EVENT_TYPES) {
    return events.removeAll()
  }

  return events.removeByType(props.type)
}

const hasEvents = computed(() =>
  props.type === ALL_EVENT_TYPES
    ? events.items.value.length > 0
    : events.items.value.some((e) => e.type === props.type)
)
</script>

<template>
  <button
    class="action-btn action-btn--danger"
    title="Clear all events"
    aria-label="Clear all events"
    @click="clearEvents"
  >
    <IconSvg
      name="trash-bin"
      class="action-btn__icon"
    />
    <span class="action-btn__text">Clear</span>
  </button>

  <!-- An empty section shows the guide itself. -->
  <SetupHelpButton
    v-if="hasSetupHelp(type) && hasEvents"
    :section-id="type"
    :section-title="PAGES_SETTINGS[type].sidebarTitle"
  />
</template>
