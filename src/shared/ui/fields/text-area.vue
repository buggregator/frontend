<script lang="ts" setup>
import { useId } from 'vue'
import FieldFrame from './field-frame.vue'

// Several lines: a body, a note. Attributes (rows, placeholder) go to it.
type Props = { label: string; mono?: boolean; error?: string; hint?: string; disabled?: boolean }
withDefaults(defineProps<Props>(), { error: '', hint: '' })
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const id = useId()
</script>

<template>
  <FieldFrame
    v-slot="{ describedBy }"
    :label="label"
    :control-id="id"
    :error="error"
    :hint="hint"
  >
    <textarea
      :id="id"
      v-model="model"
      rows="3"
      v-bind="$attrs"
      class="text-area"
      :class="{ 'text-area--mono': mono, 'text-area--error': error }"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      :disabled="disabled"
    />
  </FieldFrame>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.text-area {
  @include f.tokens;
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

  &:disabled {
    @include f.box-disabled;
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
