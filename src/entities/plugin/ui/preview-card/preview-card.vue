<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, PreviewCard } from '@/shared/ui'
import { leadFacts, leadText } from '../../lib'
import type { PluginPayload } from '../../types'

type Props = {
  event: NormalizedEvent<PluginPayload>
}

const props = defineProps<Props>()

const facts = computed(() => leadFacts(props.event.payload))
</script>

<template>
  <PreviewCard
    :event="event"
    :title="event.payload.title"
    :subtitle="leadText(event.payload)"
  >
    <template #facts>
      <span>plugin <b>{{ event.payload.plugin }}</b></span>
      <span
        v-for="(fact, i) in facts"
        :key="i"
      >{{ fact.name }} <b><HighlightText :text="fact.value" /></b></span>
    </template>
  </PreviewCard>
</template>
