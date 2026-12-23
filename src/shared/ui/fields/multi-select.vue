<script lang="ts" setup>
import { computed } from 'vue'
import PickerField from './picker-field.vue'
import type { FieldOption, FieldSize, ListStatus } from './types'

// Several values of one field with their counts; none picked is all of
// them. `excluded` (v-model:excluded) is what the list must not have.
type Props = {
  label: string
  options: FieldOption[]
  size?: FieldSize
  // One value at a time: a new pick replaces the old one.
  single?: boolean
  canExclude?: boolean
  canType?: boolean
  disabled?: boolean
  status?: ListStatus
}
const props = defineProps<Props & { modelValue?: string[]; excluded?: string[] }>()
// change: both lists of one pick at once, for a page that keeps them in the URL.
const emit = defineEmits<{
  'update:modelValue': [value: string[]]
  'update:excluded': [value: string[]]
  change: [state: { value: string[]; not: string[] }]
  load: []
}>()

const picked = computed(() => props.modelValue ?? [])
const out = computed(() => props.excluded ?? [])

const set = (value: string[], not: string[]) => {
  emit('update:modelValue', value)
  emit('update:excluded', not)
  emit('change', { value, not })
}
const without = (list: string[], value: string) => list.filter((v) => v !== value)
const toggled = (list: string[], value: string) =>
  list.includes(value) ? without(list, value) : props.single ? [value] : [...list, value]

// A value is picked or excluded, never both.
const pick = (value: string) => set(toggled(picked.value, value), without(out.value, value))
const exclude = (value: string) => set(without(picked.value, value), toggled(out.value, value))
const clear = () => set([], [])
</script>

<template>
  <PickerField
    :label="label"
    :options="options"
    :size="size"
    :can-exclude="canExclude"
    :can-type="canType"
    :disabled="disabled"
    :status="status"
    multi
    any-label="Any"
    :picked="picked"
    :excluded="out"
    :on="picked.length + out.length > 0"
    @pick="pick"
    @exclude="exclude"
    @clear="clear"
    @load="$emit('load')"
  />
</template>
