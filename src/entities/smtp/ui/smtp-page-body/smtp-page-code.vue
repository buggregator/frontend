<script lang="ts" setup>
import { CodeSnippet, SectionCard } from '@/shared/ui'

defineProps<{ code: string; language: string }>()
</script>

<template>
  <SectionCard flush>
    <CodeSnippet
      :language="language"
      :code="code"
    />
  </SectionCard>
</template>
