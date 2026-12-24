<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues, SectionCard } from '@/shared/ui'
import { appRows, deviceRows } from '../../lib/event-rows'
import type { SentryContextApp, SentryDevice } from '../../types'

// The device the app ran on, and the app itself.
const props = defineProps<{ device?: SentryDevice; app?: SentryContextApp }>()

const cards = computed(() =>
  [
    { title: 'Device', rows: props.device ? deviceRows(props.device) : [] },
    { title: 'App', rows: props.app ? appRows(props.app) : [] }
  ].filter((c) => c.rows.length)
)
</script>

<template>
  <div class="grid gap-3">
    <SectionCard
      v-for="card in cards"
      :key="card.title"
      :title="card.title"
      flush
    >
      <KeyValues :rows="card.rows" />
    </SectionCard>
  </div>
</template>
