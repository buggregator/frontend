<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { ALL_EVENT_TYPES, PAGES_SETTINGS } from '@/shared/constants'
import { clearedText, useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import type { EventType, PageEventTypes } from '@/shared/types'
import { AppButton } from '@/shared/ui'
import { SetupHelpButton, hasSetupHelp } from '../setup-guide'

const { events, lockedIds } = useEvents()
const eventsStore = useEventsStore()
const { activeProjectKey, isMultipleProjects } = storeToRefs(eventsStore)

type Props = {
  type: PageEventTypes
  title: string
}

// The actions of a feed page, for its frame's #controls.
const props = defineProps<Props>()

// No question: the notice offers «Undo» for a few seconds.
const clearEvents = () => {
  const isAll = props.type === ALL_EVENT_TYPES
  events.clear(
    clearedText({
      what: isAll ? '' : props.title,
      everyProject: isMultipleProjects.value && !activeProjectKey.value,
      favoritesStay: lockedIds.items.value.length > 0
    }),
    isAll ? undefined : (props.type as EventType)
  )
}

const hasEvents = computed(() =>
  props.type === ALL_EVENT_TYPES
    ? events.items.value.length > 0
    : events.items.value.some((e) => e.type === props.type)
)
</script>

<template>
  <AppButton
    icon="trash-bin"
    variant="danger"
    title="Clear all events"
    aria-label="Clear all events"
    @click="clearEvents"
  >
    <span class="header-word">Clear</span>
  </AppButton>

  <!-- An empty section has the same help on its own button. -->
  <SetupHelpButton
    v-if="hasSetupHelp(type) && hasEvents"
    :section-id="type"
    :section-title="PAGES_SETTINGS[type].sidebarTitle"
  />
</template>
