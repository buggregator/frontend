<script lang="ts" setup>
import { useId } from 'vue'
import FieldFrame from './field-frame.vue'
import type { FieldSize } from './types'

// A line of text. md (forms): the label above; sm (panels): the label is
// the field's name for a screen reader. Other attributes go to the input.
type Props = {
  label: string
  size?: FieldSize
  mono?: boolean
  error?: string
  hint?: string
  // «ms», «MB»: after the value.
  suffix?: string
  disabled?: boolean
}
withDefaults(defineProps<Props>(), { size: 'md', error: '', hint: '', suffix: '' })
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const id = useId()
</script>

<template>
  <FieldFrame
    v-slot="{ describedBy }"
    :label="size === 'md' ? label : ''"
    :control-id="id"
    :error="error"
    :hint="hint"
  >
    <span
      class="text-field"
      :class="[
        `text-field--${size}`,
        { 'text-field--mono': mono, 'text-field--error': error, 'text-field--disabled': disabled }
      ]"
    >
      <input
        :id="id"
        v-model="model"
        type="text"
        v-bind="$attrs"
        class="text-field__input"
        :aria-label="size === 'sm' ? label : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :disabled="disabled"
      >
      <span
        v-if="suffix"
        class="text-field__suffix"
      >{{ suffix }}</span>
    </span>
  </FieldFrame>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.text-field {
  @include f.tokens;
  @include f.box;

  &:focus-within {
    @include f.focus;
  }
}

.text-field--md {
  @include f.box-md;
}

.text-field--mono .text-field__input {
  @include f.mono;
}

.text-field--error {
  @include f.box-error;
}

.text-field--disabled,
.text-field--disabled:hover {
  @include f.box-disabled;
}

.text-field__input {
  @include f.input;
}

.text-field__suffix {
  flex: none;
  color: var(--f-label);

  .text-field--disabled & {
    color: inherit;
  }
}
</style>
