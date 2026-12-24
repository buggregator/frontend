<script lang="ts" setup>
import { computed } from 'vue'
import { EventTag, KeyValues, SectionCard } from '@/shared/ui'
import type { Sentry } from '../../types'

const props = defineProps<{ sdk: NonNullable<Sentry['sdk']> }>()

const rows = computed(() => [
  { label: 'Version', value: props.sdk.version },
  ...(props.sdk.packages ?? []).map((p) => ({ label: p.name, value: p.version }))
])
</script>

<template>
  <div class="grid gap-3">
    <SectionCard
      :title="sdk.name || 'SDK'"
      flush
    >
      <KeyValues :rows="rows" />
    </SectionCard>
    <SectionCard
      v-if="sdk.integrations?.length"
      title="Integrations"
      :count="sdk.integrations.length"
    >
      <div class="flex flex-wrap gap-1.5">
        <EventTag
          v-for="name in sdk.integrations"
          :key="name"
        >
          {{ name }}
        </EventTag>
      </div>
    </SectionCard>
  </div>
</template>
