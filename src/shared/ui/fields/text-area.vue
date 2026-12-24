<script lang="ts" setup>
import { computed, nextTick, ref, useId } from 'vue'
import FieldFrame from './field-frame.vue'

// Several lines: a body, a note. Attributes (rows, placeholder) go to it.
type Props = {
  label: string
  hideLabel?: boolean
  labelNote?: string
  id?: string
  mono?: boolean
  error?: string
  hint?: string
  disabled?: boolean
  readonly?: boolean
}
const props = withDefaults(defineProps<Props>(), { labelNote: '', id: '', error: '', hint: '' })
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const uid = useId()
const controlId = computed(() => props.id || uid)

const area = ref<HTMLTextAreaElement | null>(null)
// Puts text where the cursor is (over a selection), the cursor after it.
const insert = async (
  put: (text: string, start: number | null, end: number | null) => { text: string; caret: number }
) => {
  const el = area.value
  const { text, caret } = put(model.value, el?.selectionStart ?? null, el?.selectionEnd ?? null)
  model.value = text
  await nextTick()
  el?.focus()
  el?.setSelectionRange(caret, caret)
}
defineExpose({ insert, focus: () => area.value?.focus() })
</script>

<template>
  <FieldFrame
    :label="hideLabel ? '' : label"
    :label-note="labelNote"
    :control-id="controlId"
    :error="error"
    :hint="hint"
  >
    <template
      v-if="$slots.action"
      #action
    >
      <slot name="action" />
    </template>
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>
    <template #default="{ describedBy }">
      <textarea
        :id="controlId"
        ref="area"
        v-model="model"
        rows="3"
        v-bind="$attrs"
        class="text-area"
        :class="{ 'text-area--mono': mono, 'text-area--error': error }"
        :aria-label="hideLabel ? label : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy ?? ($attrs['aria-describedby'] as string)"
        :disabled="disabled"
        :readonly="readonly"
      />
    </template>
  </FieldFrame>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.text-area {
  @include f.box;
  @include f.box-md;

  display: block;
  height: auto;
  padding: 8px 10px;
  line-height: 1.45;
  white-space: pre-wrap;
  resize: vertical;

  &::placeholder {
    color: var(--f-label);
    opacity: 1;
  }

  &:focus-visible {
    @include f.focus;
  }

  &:disabled,
  &:read-only {
    @include f.box-disabled;
  }

  &:read-only:not(:disabled) {
    cursor: text;
  }

  @media (max-width: 639px) {
    height: auto;
    font-size: 16px;
  }
}

.text-area--mono {
  @include f.mono;
}

.text-area--error {
  @include f.box-error;
}
</style>
