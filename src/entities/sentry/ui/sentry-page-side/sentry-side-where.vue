<script lang="ts" setup>
import { KeyValues, SectionCard, type KeyValue } from '@/shared/ui'

defineProps<{ rows: KeyValue[] }>()
</script>

<template>
  <SectionCard title="Where">
    <KeyValues
      :rows="rows"
      plain
    />
  </SectionCard>
</template>
