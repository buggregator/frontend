<script lang="ts" setup>
import { nextTick, ref } from 'vue'

// On or off at once, without a Save.
type Props = {
  label: string
  // The row names it already.
  hideLabel?: boolean
  // In a row of a list: smaller in the brand skin.
  small?: boolean
  disabled?: boolean
  // Cannot be turned now, and describedBy says why: unlike a disabled one it
  // keeps its place in the Tab order.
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
    class="switch-field"
    :class="{ 'switch-field--locked': locked }"
  >
    <!-- Enter turns it too, as on a button, and does not send the form. -->
    <input
      ref="input"
      type="checkbox"
      role="switch"
      :checked="model"
      :disabled="disabled"
      :aria-disabled="locked || undefined"
      :aria-describedby="describedBy"
      @change="set(!model)"
      @keydown.enter.prevent="set(!model)"
    >
    <span
      class="switch-field__track"
      :class="{ 'switch-field__track--on': model, 'switch-field__track--small': small }"
      aria-hidden="true"
    />
    <span :class="{ 'sr-only': hideLabel }">{{ label }}</span>
  </label>
</template>

<style lang="scss" scoped>
@use './toggle-line' as t;

.switch-field {
  @include t.line;
}

.switch-field--locked {
  opacity: 0.5;
  cursor: not-allowed;
}

.switch-field__track {
  @include t.mark-focus;

  position: relative;
  flex: none;
  --h: var(--f-switch-h, 18px);

  width: calc(var(--h) + 14px);
  height: var(--h);
  border-radius: 10px;
  background: var(--f-line);

  &::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: calc(var(--h) - 4px);
    height: calc(var(--h) - 4px);
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s;
  }
}

.switch-field__track--small {
  --h: var(--f-switch-h-small, 18px);
}

.switch-field__track--on {
  background: #2563eb;

  &::after {
    transform: translateX(14px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .switch-field__track::after {
    transition: none;
  }
}
</style>
