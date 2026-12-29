<script lang="ts" setup>
import { computed } from 'vue'
import { bodyCode } from '@/shared/lib/highlight'
import { CodeSnippet, KeyValues, SectionCard } from '@/shared/ui'
import type { PluginRequest } from '../../types'

// What came in, before the plugin made a card of it.
const props = defineProps<{ request: PluginRequest }>()

const rows = computed(() => [
  { label: 'Request', value: `${props.request.method} ${props.request.uri}` },
  { label: 'Host', value: props.request.host },
  ...Object.entries(props.request.headers ?? {}).map(([label, values]) => ({
    label,
    value: [values].flat().join(', ')
  }))
])
const body = computed(() => bodyCode(props.request.body, 'application/json'))
</script>

<template>
  <SectionCard
    title="Request as sent"
    flush
    data-test="plugin-request"
  >
    <KeyValues :rows="rows" />
    <CodeSnippet
      class="plugin-request__body"
      :code="body.code"
      :language="body.language"
      max-height="60vh"
    />
  </SectionCard>
</template>

<style lang="scss" scoped>
.section-card .plugin-request__body {
  border-top: 1px solid var(--edge);
}
</style>
