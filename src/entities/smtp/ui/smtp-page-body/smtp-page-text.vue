<script lang="ts" setup>
import { SectionCard } from '@/shared/ui'

defineProps<{ text: string }>()
</script>

<template>
  <SectionCard>
    <pre class="mail-text">{{ text }}</pre>
  </SectionCard>
</template>

<style lang="scss" scoped>
.mail-text {
  @apply font-mono;

  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
