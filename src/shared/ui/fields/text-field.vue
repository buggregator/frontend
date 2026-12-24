<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import FieldFrame from './field-frame.vue'
import type { FieldSize } from './types'

// A line of text. md (forms): the label above; sm (panels): the label is
// the field's name for a screen reader. Other attributes go to the input.
type Props = {
  label: string
  // md without the label above: a row of a table of fields.
  hideLabel?: boolean
  labelNote?: string
  id?: string
  size?: FieldSize
  mono?: boolean
  // For a few characters: a status code, a delay.
  short?: boolean
  error?: string
  // The error is told elsewhere (one text for a row of fields).
  invalid?: boolean
  hint?: string
  // «/mock»: before the value; «ms», «MB»: after it.
  prefix?: string
  suffix?: string
  disabled?: boolean
  readonly?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  labelNote: '',
  id: '',
  size: 'md',
  error: '',
  hint: '',
  prefix: '',
  suffix: ''
})
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const uid = useId()
const controlId = computed(() => props.id || uid)
const hasLabel = computed(() => props.size === 'md' && !props.hideLabel)
const isBad = computed(() => props.invalid || !!props.error)

const input = ref<HTMLInputElement | null>(null)
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <FieldFrame
    :label="hasLabel ? label : ''"
    :label-note="labelNote"
    :control-id="controlId"
    :error="error"
    :hint="hint"
  >
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>
    <template #default="{ describedBy }">
      <span
        class="text-field"
        :class="[
          `text-field--${size}`,
          { 'text-field--mono': mono, 'text-field--short': short, 'text-field--error': isBad }
        ]"
      >
        <span
          v-if="prefix"
          class="text-field__affix"
        >{{ prefix }}</span>
        <input
          :id="controlId"
          ref="input"
          v-model="model"
          type="text"
          v-bind="$attrs"
          class="text-field__input"
          :aria-label="hasLabel ? undefined : label"
          :aria-invalid="isBad ? 'true' : undefined"
          :aria-describedby="describedBy ?? ($attrs['aria-describedby'] as string)"
          :disabled="disabled"
          :readonly="readonly"
        >
        <span
          v-if="suffix"
          class="text-field__affix"
        >{{ suffix }}</span>
      </span>
    </template>
  </FieldFrame>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.text-field {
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

.text-field--short {
  width: 112px;
}

// The input's own state, not the prop: a disabled fieldset counts too. Named,
// for any element that takes no text is :read-only, the suffix as well.
.text-field:has(input:disabled, input:read-only) {
  @include f.box-disabled;
}

.text-field:has(input:read-only:not(:disabled)) {
  cursor: text;
}

.text-field__input {
  @include f.input;
}

.text-field__affix {
  flex: none;
  color: var(--f-label);

  .text-field:has(:disabled) & {
    color: inherit;
  }
}
</style>
