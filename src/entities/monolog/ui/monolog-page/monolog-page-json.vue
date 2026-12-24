<script lang="ts" setup>
import { computed } from 'vue'
import { CopyButton, JsonTreeView, SectionCard } from '@/shared/ui'
import { jsonOpenDepth } from '../../lib'

const props = defineProps<{ title: string; value: unknown }>()

const text = computed(() => JSON.stringify(props.value, null, 2))
</script>

<template>
  <SectionCard
    :title="title"
    flush
  >
    <template #actions>
      <CopyButton
        icon-only
        :text="text"
        :label="`Copy: ${title}`"
      />
    </template>
    <JsonTreeView
      :value="value"
      :open-depth="jsonOpenDepth(value)"
    />
  </SectionCard>
</template>
