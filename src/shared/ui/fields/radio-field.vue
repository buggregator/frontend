<script lang="ts" setup>
// One line of a radio group: the lines share `name` and v-model.
type Props = {
  label: string
  value: string
  name: string
  disabled?: boolean
  describedBy?: string
}
defineProps<Props>()
const model = defineModel<string>({ default: '' })
</script>

<template>
  <label class="radio-field">
    <input
      v-model="model"
      type="radio"
      :name="name"
      :value="value"
      :disabled="disabled"
      :aria-describedby="describedBy"
    />
    <span
      class="radio-field__box"
      :class="{ 'radio-field__box--on': model === value }"
      aria-hidden="true"
    />
    {{ label }}
  </label>
</template>

<style lang="scss" scoped>
@use './toggle-line' as t;

.radio-field {
  @include t.line;
}

.radio-field__box {
  @include t.box;
  @include t.mark-focus;

  border-radius: 50%;
}

.radio-field__box--on {
  border: 5px solid var(--f-on-line);
}
</style>
