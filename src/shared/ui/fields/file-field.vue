<script lang="ts" setup>
import { computed, useId } from 'vue'
import { IconSvg } from '../icon-svg'
import FieldFrame from './field-frame.vue'

// A file: the whole box opens the browser's window.
type Props = { label: string; accept?: string; error?: string; hint?: string; disabled?: boolean }
withDefaults(defineProps<Props>(), { accept: undefined, error: '', hint: '' })
const model = defineModel<File | null>({ default: null })
const id = useId()
const name = computed(() => model.value?.name ?? 'Choose file')
const onChange = (e: Event) => (model.value = (e.target as HTMLInputElement).files?.[0] ?? null)
</script>

<template>
  <FieldFrame
    v-slot="{ describedBy }"
    :label="label"
    :control-id="id"
    :error="error"
    :hint="hint"
  >
    <span
      class="file-field"
      :class="{ 'file-field--error': error, 'file-field--disabled': disabled }"
    >
      <IconSvg
        name="file"
        size="sm"
      />
      <span class="file-field__name">{{ name }}</span>
      <input
        :id="id"
        type="file"
        class="file-field__input"
        :accept="accept"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :disabled="disabled"
        @change="onChange"
      >
    </span>
  </FieldFrame>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.file-field {
  @include f.tokens;
  @include f.box;
  @include f.box-md;

  position: relative;

  &:focus-within {
    @include f.focus;
  }
}

.file-field--error {
  @include f.box-error;
}

.file-field--disabled,
.file-field--disabled:hover {
  @include f.box-disabled;
}

.file-field__name {
  overflow: hidden;
  line-height: 1.4;
  text-overflow: ellipsis;
}

.file-field__input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
</style>
