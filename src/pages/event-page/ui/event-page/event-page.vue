<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { EventControls, KeyHintBar, PageFrame } from '@/widgets/ui'
import { EventPageMapper, hasEventTabs } from '@/widgets/ui/event-page-mapper'
import { PAGES_SETTINGS, eventKind } from '@/shared/constants'
import { describeLoadError } from '@/shared/lib/io'
import { logger } from '@/shared/lib/logger'
import { usePaneTitle } from '@/shared/lib/shell'
import { useKeyHints } from '@/shared/lib/shortcuts'
import { useEventUpdates, useEvents } from '@/shared/lib/use-events'
import { type EventId, type PageEventTypes, type ServerEvent, isEventType } from '@/shared/types'
import { SkeletonLoader } from '@/shared/ui/skeleton-loader'
import { StatusPanel } from '@/shared/ui/status-panel'

const route = useRoute()
const { showHintBar } = useKeyHints()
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

// Row 1: crumbs and actions; row 2: the event's tabs, which the event's own
// page puts there (design #6737 A). Shown with the event, so it never waits
// empty under a load error.
const withTabs = computed(() => !!serverEvent.value && hasEventTabs(resolvedType.value))

// A missing event and a failed load are different answers: the first is
// final (deleted, cleared, a wrong link), the second can be tried again.
const loadError = ref('')
const isMissing = ref(false)

const listPath = computed(() => {
  if (route.path.startsWith('/sentry/')) return '/sentry/exceptions'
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
    if (old !== undefined) serverEvent.value = null
    getEvent()
  },
  { immediate: true }
)
</script>

<template>
  <PageFrame
    class="events-list-page"
    :title="eventId.substring(0, 8)"
    :title-hint="eventId"
    :heading="resolvedType ? `${eventKind(resolvedType)} event` : 'Event'"
    :crumbs="[{ label: title, to: listPath }]"
    :toolbar="withTabs"
  >
    <!-- Nothing to copy or delete when the event is gone. -->
    <template
      v-if="!isMissing"
      #controls
    >
      <EventControls
        :event-id="eventId"
        :list="listPath"
      />
    </template>

    <SkeletonLoader
      v-if="isLoading && !serverEvent"
      variant="event-detail"
    />

    <StatusPanel
      v-if="isMissing"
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

    <EventPageMapper
      v-if="serverEvent"
      :event="serverEvent"
    />

    <!-- Room for the key hint bar, so it does not cover the page end. -->
    <div
      v-if="showHintBar"
      class="event-page__hint-room"
      aria-hidden="true"
    />
    <KeyHintBar bar="event-page" />
  </PageFrame>
</template>

<style lang="scss" scoped>
.events-list-page {
  display: block;
}

.event-page__hint-room {
  @apply hidden md:block h-12 flex-none;
}
</style>
