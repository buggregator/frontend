<script lang="ts" setup>
import { JsonTreeView, SectionCard } from '@/shared/ui'

// A command with its options, a job, a body: whatever the app told.
defineProps<{ title: string; value: unknown }>()
</script>

<template>
  <SectionCard :title="title">
    <JsonTreeView
      v-if="typeof value === 'object'"
      :value="value"
    />
    <p
      v-else
      class="inspector-context__text"
    >
      {{ value }}
    </p>
  </SectionCard>
</template>

<style lang="scss" scoped>
.inspector-context__text {
  @apply font-mono;

  font-size: 12px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
