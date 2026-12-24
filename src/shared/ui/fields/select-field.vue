<script lang="ts" setup>
import { computed } from 'vue'
import PickerField from './picker-field.vue'
import type { FieldOption, FieldSize, ListStatus } from './types'

// One value out of a list; never the browser's <select>. «» is «nothing
// picked»: with `anyLabel` the field can go back to it.
type Props = {
  label: string
  hideLabel?: boolean
  id?: string
  options: FieldOption[]
  anyLabel?: string
  size?: FieldSize
  // A picked value narrows a list: blue, with ×.
  filter?: boolean
  mono?: boolean
  disabled?: boolean
  error?: string
  invalid?: boolean
  describedBy?: string
  hint?: string
  status?: ListStatus
}
const props = defineProps<Props>()
defineEmits<{ load: [] }>()
const model = defineModel<string>({ default: '' })

const picked = computed(() =>
  model.value || props.options.some((o) => o.value === '') ? [model.value] : []
)
</script>

<template>
  <PickerField
    :id="id"
    :label="label"
    :hide-label="hideLabel"
    :options="options"
    :any-label="anyLabel"
    :size="size"
    :mono="mono"
    :disabled="disabled"
    :error="error"
    :invalid="invalid"
    :described-by="describedBy"
    :hint="hint"
    :status="status"
    :picked="picked"
    :on="filter && !!model"
    @pick="model = $event"
    @clear="model = ''"
    @load="$emit('load')"
  >
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>
  </PickerField>
</template>
