<script lang="ts" setup>
// On or off at once, without a Save. hideLabel: the row names it already.
defineProps<{ label: string; hideLabel?: boolean; disabled?: boolean }>()
const model = defineModel<boolean>({ default: false })
</script>

<template>
  <label class="switch-field">
    <input
      v-model="model"
      type="checkbox"
      role="switch"
      :disabled="disabled"
    >
    <span
      class="switch-field__track"
      :class="{ 'switch-field__track--on': model }"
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

.switch-field__track {
  @include t.mark-focus;

  position: relative;
  flex: none;
  width: 32px;
  height: 18px;
  border-radius: 9px;
  background: #6b7280;

  &::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s;
  }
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
