<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { PAGES_SETTINGS, eventKind } from '@/shared/constants'
import { describeLoadError } from '@/shared/lib/io'
import { logger } from '@/shared/lib/logger'
import { usePaneTitle, useShell } from '@/shared/lib/shell'
import { useEventUpdates, useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { type EventId, EventTypes, type PageEventTypes, type ServerEvent, isEventType } from '@/shared/types'
import { SkeletonLoader } from '@/shared/ui/skeleton-loader'
import { StatusPanel } from '@/shared/ui/status-panel'
import EventAlone from './event-alone.vue'

const route = useRoute()
const eventsStore = useEventsStore()
const shell = useShell()
// The router keeps this page when only :id changes (a desktop notification
// opens another error while one is open), so the id is read live.
const eventId = computed(() => route.params.id as EventId)

const {
  events: { getItem }
} = useEvents()
const isLoading = ref(false)
const serverEvent = ref<ServerEvent<unknown> | null>(null)

const paramsType = computed(() => (route.params.type || undefined) as PageEventTypes | undefined)

// Determine the event type: from route params, or from the loaded event's type.
const resolvedType = computed(() => {
  if (paramsType.value) return paramsType.value
  if (isEventType(serverEvent.value?.type)) return serverEvent.value.type
  return undefined
})

const title = computed(
  () => (resolvedType.value ? PAGES_SETTINGS[resolvedType.value]?.title : '') || ''
)
// The type of /event/:id is known only after the event loads.
usePaneTitle(computed(() => `${title.value || 'Event'} > ${eventId.value} | Buggregator`))

// A missing event and a failed load are different answers: the first is
// final (deleted, cleared, a wrong link), the second can be tried again.
const loadError = ref('')
const isMissing = ref(false)

const listPath = computed(() => {
  if (route.path.startsWith('/sentry/')) return '/sentry/exceptions'
  // /mcp belongs to the server.
  if (paramsType.value === EventTypes.Mcp) return '/mcp-servers/events'
  return paramsType.value ? `/${paramsType.value}` : '/'
})

const getEvent = async () => {
  const id = eventId.value
  isLoading.value = true
  loadError.value = ''
  isMissing.value = false

  try {
    const loaded = await getItem(id)
    // A newer id was asked for meanwhile: its answer wins.
    if (id !== eventId.value) return
    serverEvent.value = loaded
    isMissing.value = !serverEvent.value
  } catch (error) {
    logger(['UI: Failed to load event page', error])
    if (id === eventId.value) loadError.value = describeLoadError(error)
  } finally {
    // The newer request owns the spinner.
    if (id === eventId.value) isLoading.value = false
  }
}

// The server updated the open event in place (frontend#416 replace key, Ray
// follow-ups): load it again and keep the shown version until the new one is
// here; a failed reload keeps it too.
useEventUpdates(eventId, async () => {
  const id = eventId.value
  try {
    const loaded = await getItem(id)
    if (id === eventId.value && loaded) serverEvent.value = loaded
  } catch (error) {
    logger(['UI: Failed to reload updated event', error])
  }
})

// Another id: drop the old event, so its page does not show under the new title.
watch(
  eventId,
  (id, old) => {
    // Leaving for another page also changes the route: nothing to load then.
    if (!id) return
    eventsStore.openedId = id
    if (old !== undefined) serverEvent.value = null
    getEvent()
  },
  { immediate: true }
)
</script>

<template>
  <component
    :is="shell?.event ?? EventAlone"
    class="events-list-page"
    :event-id="eventId"
    :event="serverEvent"
    :is-missing="isMissing"
    :list="listPath"
    :title="title"
    :kind="resolvedType ? eventKind(resolvedType) : 'Event'"
  >
    <SkeletonLoader
      v-if="isLoading"
      variant="event-detail"
    />

    <StatusPanel
      v-else-if="isMissing"
      title="This event is gone"
      text="Somebody deleted or cleared it, or the link is not whole."
      action-label="Back to the list"
      action-icon="arrow-left"
      :action-to="listPath"
    />

    <StatusPanel
      v-else-if="loadError"
      tone="error"
      title="Could not load the event"
      :text="loadError"
      action-label="Try again"
      @action="getEvent"
    />
  </component>
</template>

<style lang="scss" scoped>
.events-list-page {
  display: block;
}
</style>
