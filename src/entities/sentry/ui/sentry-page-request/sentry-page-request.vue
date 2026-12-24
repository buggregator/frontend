<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet, KeyValues, SectionCard } from '@/shared/ui'
import { sentRows } from '../../lib/event-rows'
import type { SentryRequest } from '../../types'

const props = defineProps<{ request: SentryRequest }>()

const title = computed(() => [props.request.method || 'GET', props.request.url].filter(Boolean).join(' '))
const headers = computed(() =>
  sentRows(
    Object.entries(props.request.headers ?? {}).map(([name, value]) => [
      name,
      Array.isArray(value) ? value.join(', ') : value
    ])
  )
)

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === '' || (typeof v === 'object' && !Object.keys(v).length)
const parts = computed(() =>
  [
    { title: 'Query', value: props.request.query_string },
    { title: 'Body', value: props.request.data }
  ].filter((p) => !isEmpty(p.value))
)
</script>

<template>
  <div class="grid gap-3">
    <SectionCard
      :title="title"
      flush
    >
      <KeyValues :rows="headers" />
    </SectionCard>
    <SectionCard
      v-for="part in parts"
      :key="part.title"
      :title="part.title"
      flush
    >
      <CodeSnippet
        :language="typeof part.value === 'string' ? 'plaintext' : 'json'"
        :code="part.value"
      />
    </SectionCard>
  </div>
</template>
