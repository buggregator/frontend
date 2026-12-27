<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues, SectionCard } from '@/shared/ui'
import { contextRows, tagRows, userRows } from '../../lib/event-rows'
import type { Sentry } from '../../types'

const props = defineProps<{ payload: Sentry }>()

const cards = computed(() =>
  [
    { title: 'User', rows: userRows(props.payload) },
    { title: 'Tags', rows: tagRows(props.payload) },
    { title: 'Runtime', rows: contextRows(props.payload) }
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
