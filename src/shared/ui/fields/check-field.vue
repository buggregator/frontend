<script lang="ts" setup>
import { IconSvg } from '../icon-svg'

defineProps<{ label: string; disabled?: boolean }>()
const model = defineModel<boolean>({ default: false })
</script>

<template>
  <label class="check-field">
    <input
      v-model="model"
      type="checkbox"
      :disabled="disabled"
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
    {{ label }}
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

  border-radius: 3px;
}

.check-field__box--on {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}
</style>
