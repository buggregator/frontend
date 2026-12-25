<script lang="ts" setup>
import { useShell } from '@/shared/lib/shell'
import type { FeedProps } from '../layout-preview-events'
import { CardsAlone } from './cards-alone'

// The events of a page, as the shell in use lists them: cards, or its own list.
const props = withDefaults(defineProps<FeedProps>(), {
  title: '',
  filter: undefined,
  filterEmpty: undefined
})
const emit = defineEmits<{ 'clear-filter': []; count: [shown: number, total: number] }>()
const shell = useShell()
</script>

<template>
  <component
    :is="shell?.feed ?? CardsAlone"
    v-bind="props"
    @clear-filter="emit('clear-filter')"
    @count="(shown: number, total: number) => emit('count', shown, total)"
  >
    <template
      v-if="$slots.empty"
      #empty
    >
      <slot name="empty" />
    </template>
  </component>
</template>
