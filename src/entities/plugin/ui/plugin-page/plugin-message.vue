<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues, SectionCard } from '@/shared/ui'
import type { PluginRequest } from '../../types'
import { WireView } from '../wire-view'

// What came to the port of a plugin, byte for byte.
const props = defineProps<{ request: PluginRequest }>()

const rows = computed(() => [
  { label: 'Port', value: props.request.uri.replace(/^:/, '') },
  { label: 'From', value: props.request.host }
])
</script>

<template>
  <SectionCard
    title="Message as sent"
    flush
    data-test="plugin-message"
  >
    <KeyValues :rows="rows" />
    <WireView
      class="plugin-message__bytes"
      label="Message"
      :bytes="request.bytes"
      max-height="60vh"
    />
  </SectionCard>
</template>

<style lang="scss" scoped>
.section-card .plugin-message__bytes {
  border-top: 1px solid var(--edge);

  :deep(.wire-view__bar) {
    padding: 4px 14px;
  }
}
</style>
