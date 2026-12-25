<script lang="ts" setup>
import { computed } from 'vue'
import { ALL_EVENT_TYPES, PAGES_SETTINGS } from '@/shared/constants'
import { useEvents } from '@/shared/lib/use-events'
import type { EventType, PageEventTypes } from '@/shared/types'
import { AppButton } from '@/shared/ui'
import { SetupHelpButton, hasSetupHelp } from '../setup-guide'

const { events, getItemsCount } = useEvents()

type Props = {
  type: PageEventTypes
  title: string
  // The page has the setup help on a button of its own.
  withoutHelp?: boolean
}

// The actions of a feed page, for its frame's #controls.
const props = defineProps<Props>()

// No question: the notice offers «Undo» for a few seconds.
const clearEvents = () =>
  props.type === ALL_EVENT_TYPES ? events.clear() : events.clear(props.type as EventType, props.title)

const hasEvents = computed(() =>
  props.type === ALL_EVENT_TYPES
    ? events.items.value.length > 0
    : getItemsCount.value(props.type as EventType) > 0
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
    v-if="!withoutHelp && hasSetupHelp(type) && hasEvents"
    :section-id="type"
    :section-title="PAGES_SETTINGS[type].sidebarTitle"
  />
</template>
