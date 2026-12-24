<script lang="ts" setup>
import { KeyValues, SectionCard, type KeyValue } from '@/shared/ui'

defineProps<{ title: string; rows: KeyValue[] }>()
</script>

<template>
  <SectionCard
    :title="title"
    flush
  >
    <KeyValues :rows="rows" />
  </SectionCard>
</template>
