<script lang="ts" setup>
import { computed } from 'vue'
import { methodTone, statusTone } from '../../lib/mock-format'

type Props = {
  method?: string
  status?: number
}

const props = defineProps<Props>()

const tone = computed(() =>
  props.status !== undefined ? statusTone(props.status) : methodTone(props.method || '')
)
const text = computed(() =>
  props.status !== undefined ? String(props.status) : (props.method || '').toUpperCase()
)
</script>

<template>
  <span
    class="mock-badge"
    :class="[tone, { 'mock-badge--method': status === undefined }]"
  >{{ text }}</span>
</template>

<style lang="scss" scoped>
.mock-badge {
  @apply inline-flex items-center justify-center shrink-0 px-1.5;
  @apply font-mono leading-[18px] min-w-[2.75rem];
  border-radius: var(--tag-r, 0.25rem);
  font-size: var(--tag-size, 0.7rem);
  font-weight: var(--tag-weight, 600);
}

// A method is a word in its colour, only the answer has a ground.
.mock-badge.mock-badge--method {
  justify-content: flex-start;
  min-width: 0;
  padding: 0;
  background: none;
  font-size: 12px;
  font-weight: 600;
}
</style>
