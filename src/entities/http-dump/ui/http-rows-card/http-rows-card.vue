<script lang="ts" setup>
import { computed } from 'vue'
import { CopyButton, KeyValues, SectionCard } from '@/shared/ui'
import { fieldRows } from '../../lib'

// Headers, a query, a form: names and values with one button to copy them all.
type Props = {
  title: string
  fields: Record<string, unknown>
}

const props = defineProps<Props>()

const rows = computed(() => fieldRows(props.fields))
const text = computed(() =>
  fieldRows(props.fields)
    .map(({ label, value }) => `${label}: ${typeof value === 'object' ? JSON.stringify(value) : value === '(empty)' ? '' : value}`)
    .join('\n')
)
</script>

<template>
  <SectionCard
    :title="title"
    :count="rows.length"
    flush
  >
    <template #actions>
      <CopyButton
        icon-only
        :text="text"
        :label="`Copy: ${title}`"
      />
    </template>
    <slot name="note" />
    <KeyValues :rows="rows" />
  </SectionCard>
</template>
