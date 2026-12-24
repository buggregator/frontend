<script lang="ts" setup>
import { CodeSnippet, SectionCard } from '@/shared/ui'

defineProps<{ html: string }>()
</script>

<template>
  <SectionCard flush>
    <CodeSnippet
      language="html"
      :code="html"
      wrap
    />
  </SectionCard>
</template>
