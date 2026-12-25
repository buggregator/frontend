<script lang="ts" setup>
import { computed } from 'vue'
import { EventControls, KeyHintBar, PageFrame } from '@/widgets/ui'
import { EventPageMapper, hasEventTabs } from '@/widgets/ui/event-page-mapper'
import type { OpenedEventProps } from '@/shared/lib/shell'
import { useKeyHints } from '@/shared/lib/shortcuts'

// One event on a page of its own. A shell may show it otherwise (Shell.event).
const props = defineProps<OpenedEventProps>()
defineSlots<{ default(): unknown }>()

const { showHintBar } = useKeyHints()

// Row 1: crumbs and actions; row 2: the event's tabs, which the event's own
// page puts there (design #6737 A). Shown with the event, so it never waits
// empty under a load error.
const withTabs = computed(() => hasEventTabs(props.event?.type))
</script>

<template>
  <PageFrame
    :title="eventId.substring(0, 8)"
    :title-hint="eventId"
    :heading="kind === 'Event' ? kind : `${kind} event`"
    :crumbs="[{ label: title, to: list }]"
    :toolbar="withTabs"
  >
    <!-- Nothing to copy or delete when the event is gone. -->
    <template
      v-if="!isMissing"
      #controls
    >
      <EventControls
        :event-id="eventId"
        :list="list"
      />
    </template>

    <EventPageMapper
      v-if="event"
      :event="event"
    />
    <slot v-else />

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
.event-page__hint-room {
  @apply hidden md:block h-12 flex-none;
}
</style>
