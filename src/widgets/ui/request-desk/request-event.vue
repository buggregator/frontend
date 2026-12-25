<script lang="ts" setup>
import type { ServerEvent } from '@/shared/types'
import { type EventSection, provideHeaderToolbar } from '@/shared/ui'
import { EventPageMapper } from '../event-page-mapper'

// One event inside its request: the second line of the header has the sections
// of the request, so the tabs of the event stand above its own content.
defineProps<{ event: ServerEvent<unknown>; extra: EventSection[] }>()
provideHeaderToolbar(false)
</script>

<template>
  <EventPageMapper
    :event="event"
    :extra="extra"
  />
</template>
