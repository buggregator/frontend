<script lang="ts" setup>
import { computed, toRef } from 'vue'
import { AppButton } from '@/shared/ui'
import { useCopyCode } from '@/shared/ui/code-snippet'

type Props = {
  text: string
  // What is copied, for the button's name: «Copy the text».
  what: string
}

const props = defineProps<Props>()

const { state, copy } = useCopyCode(toRef(props, 'text'))

const LABELS = { idle: 'Copy', copied: 'Copied', failed: 'Not copied' }
const label = computed(() => LABELS[state.value])
</script>

<template>
  <AppButton
    size="sm"
    :icon="state === 'copied' ? 'check' : 'copy'"
    :aria-label="state === 'idle' ? `Copy ${what}` : label"
    @click="copy"
  >
    <span aria-live="polite">{{ label }}</span>
  </AppButton>
</template>
