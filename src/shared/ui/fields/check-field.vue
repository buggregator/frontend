<script lang="ts" setup>
import { nextTick, ref } from 'vue'
import { IconSvg } from '../icon-svg'

// hideLabel: the row names it already.
// locked: cannot be changed now, and describedBy says why; unlike a disabled
// one it keeps its place in the Tab order.
// half: a part of what it stands for is on. The slot draws the row beside the
// box in place of the label: the whole of it is the target.
type Props = {
  label: string
  half?: boolean
  hideLabel?: boolean
  disabled?: boolean
  locked?: boolean
  describedBy?: string
}
const props = defineProps<Props>()
const model = defineModel<boolean>({ default: false })

const input = ref<HTMLInputElement | null>(null)
// A page that could not save keeps the old value: the box follows it back.
const set = async (value: boolean) => {
  if (!props.locked) model.value = value
  await nextTick()
  if (input.value) input.value.checked = model.value
}
</script>

<template>
  <label
    class="check-field"
    :class="{ 'check-field--locked': locked }"
  >
    <input
      ref="input"
      type="checkbox"
      :checked="model"
      :indeterminate="half"
      :disabled="disabled"
      :aria-disabled="locked || undefined"
      :aria-describedby="describedBy"
      @change="set(!model)"
    >
    <span
      class="check-field__box"
      :class="{ 'check-field__box--on': model || half }"
      aria-hidden="true"
    ><IconSvg
      v-if="model || half"
      :name="half ? 'minus' : 'check'"
      size="xs"
    /></span>
    <slot><span :class="{ 'sr-only': hideLabel }">{{ label }}</span></slot>
  </label>
</template>

<style lang="scss" scoped>
@use './toggle-line' as t;

.check-field {
  @include t.line;
}

.check-field--locked {
  opacity: 0.5;
  cursor: not-allowed;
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
