<script lang="ts" setup>
import { errorId, shownNumber, toNumber, valueOf } from './field'

// A short number with its unit: status, delay, random extra, chance, seed.
type Props = {
  name: string
  label: string
  modelValue: number
  errors: Record<string, string>
  unit?: string
}

defineProps<Props>()
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
</script>

<template>
  <div class="rule-field">
    <label
      class="rule-field__label"
      :for="`proxy-f-${name}`"
    >{{ label }}</label>
    <span :class="{ 'rule-addon': unit }">
      <input
        :id="`proxy-f-${name}`"
        class="rule-input rule-input--mono rule-input--short"
        :class="{ 'rule-input--error': errors[name] }"
        inputmode="numeric"
        autocomplete="off"
        :value="shownNumber(modelValue)"
        :aria-invalid="errors[name] ? 'true' : undefined"
        :aria-describedby="errorId(errors, name)"
        @input="emit('update:modelValue', toNumber(valueOf($event)))"
      >
      <span
        v-if="unit"
        class="rule-addon__text"
      >{{ unit }}</span>
    </span>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
</style>
