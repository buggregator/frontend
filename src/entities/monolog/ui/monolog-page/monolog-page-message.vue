<script lang="ts" setup>
import { CodeSnippet, SectionCard } from '@/shared/ui'

defineProps<{ message: string }>()
</script>

<template>
  <SectionCard
    title="Message"
    flush
  >
    <CodeSnippet
      :code="message"
      :copyable="false"
      wrap
    />
  </SectionCard>
</template>
