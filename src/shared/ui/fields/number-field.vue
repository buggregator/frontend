<script lang="ts" setup>
import { computed } from 'vue'
import TextField from './text-field.vue'
import type { FieldSize } from './types'

// A number, often with its unit; empty is null. Text that is no number
// stays in the box and reaches the page as NaN, for its error.
type Props = {
  label: string
  size?: FieldSize
  error?: string
  hint?: string
  suffix?: string
  disabled?: boolean
}
defineProps<Props>()
const model = defineModel<number | null>({ default: null })

const text = computed({
  get: () => (model.value == null ? '' : String(model.value)),
  set: (value: string) => (model.value = value.trim() === '' ? null : Number(value))
})
</script>

<template>
  <TextField
    v-model="text"
    :label="label"
    :size="size"
    :error="error"
    :hint="hint"
    :suffix="suffix"
    :disabled="disabled"
    inputmode="numeric"
  />
</template>
