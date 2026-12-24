<script lang="ts" setup>
import { ref, watch } from 'vue'
import TextField from './text-field.vue'
import type { FieldSize } from './types'

// A number, often with its unit; empty is null. Text that is no number
// stays in the box and reaches the page as NaN, for its error.
// Everything else TextField knows (id, short, readonly) passes through.
type Props = {
  label: string
  size?: FieldSize
  error?: string
  hint?: string
  suffix?: string
}
defineProps<Props>()
const model = defineModel<number | null>({ default: null })

const toText = (value: number | null) => (value == null || Number.isNaN(value) ? '' : String(value))
const toNumber = (value: string) => (value.trim() === '' ? null : Number(value))

// What was typed: «-», «1.» and «abc» are not to be rewritten on the way.
const text = ref(toText(model.value))
watch(text, (value) => (model.value = toNumber(value)), { flush: 'sync' })
watch(model, (value) => {
  if (!Object.is(value, toNumber(text.value))) text.value = toText(value)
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
    mono
    inputmode="numeric"
    autocomplete="off"
  >
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>
  </TextField>
</template>
