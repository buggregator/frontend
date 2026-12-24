<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventTag, EventView } from '@/shared/ui'
import { htmlSize, htmlTitle } from '../../lib/html-event'
import type { HtmlPayload } from '../../types'
import { useHtmlSections } from './use-html-sections'

type Props = {
  event: NormalizedEvent<HtmlPayload>
}

const props = defineProps<Props>()

const { sections } = useHtmlSections(() => props.event)
const size = computed(() => htmlSize(props.event.payload))
</script>

<template>
  <EventView
    :type="event.type"
    :title="htmlTitle(event.payload)"
    :date="event.date"
    :sections="sections"
    tabs-label="HTML page"
    url-fragment
  >
    <template #facts>
      <EventTag
        v-if="size"
        data-test="html-size"
      >
        {{ size }}
      </EventTag>
    </template>
  </EventView>
</template>
