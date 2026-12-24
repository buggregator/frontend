<script lang="ts" setup>
import { nextTick, ref } from 'vue'
import { IconSvg } from '../icon-svg'

// hideLabel: the row names it already.
type Props = { label: string; hideLabel?: boolean; disabled?: boolean; describedBy?: string }
defineProps<Props>()
const model = defineModel<boolean>({ default: false })

const input = ref<HTMLInputElement | null>(null)
// A page that could not save keeps the old value: the box follows it back.
const set = async (value: boolean) => {
  model.value = value
  await nextTick()
  if (input.value) input.value.checked = model.value
}
</script>

<template>
  <label class="check-field">
    <input
      ref="input"
      type="checkbox"
      :checked="model"
      :disabled="disabled"
      :aria-describedby="describedBy"
      @change="set(!model)"
    >
    <span
      class="check-field__box"
      :class="{ 'check-field__box--on': model }"
      aria-hidden="true"
    ><IconSvg
      v-if="model"
      name="check"
      size="xs"
    /></span>
    <span :class="{ 'sr-only': hideLabel }">{{ label }}</span>
  </label>
</template>

<style lang="scss" scoped>
@use './toggle-line' as t;

.check-field {
  @include t.line;
}

.check-field__box {
  @include t.box;
  @include t.mark-focus;

  border-radius: var(--f-mark-r, 3px);
}

.check-field__box--on {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}
</style>
