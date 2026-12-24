<script lang="ts" setup>
import { IconSvg } from '../icon-svg'
import { formatCount, optionLabel, type FieldOption } from './types'

// Several of a few visible values: an outlined group, a tick on what is on.
// None picked is all of them, so the first click leaves only its value.
defineProps<{ label: string; options: FieldOption[]; testPrefix?: string; disabled?: boolean }>()
const model = defineModel<string[]>({ default: () => [] })

const isOn = (value: string) => model.value.includes(value)
const toggle = (value: string) =>
  (model.value = isOn(value) ? model.value.filter((v) => v !== value) : [...model.value, value])
const nameOf = (o: FieldOption) =>
  o.count != null ? `${optionLabel(o)}, ${formatCount(o.count)}` : optionLabel(o)
</script>

<template>
  <div
    class="choice-chips"
    :class="{ 'choice-chips--disabled': disabled }"
    role="group"
    :aria-label="label"
  >
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="choice-chips__chip"
      :aria-pressed="isOn(o.value)"
      :aria-label="nameOf(o)"
      :title="o.title"
      :disabled="disabled"
      :data-test="testPrefix ? `${testPrefix}${o.value}` : undefined"
      @click="toggle(o.value)"
    >
      <IconSvg
        v-if="isOn(o.value)"
        name="check"
        size="xs"
      />
      {{ optionLabel(o) }}
      <span
        v-if="o.count != null"
        class="choice-chips__count"
      >{{ formatCount(o.count) }}</span>
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.choice-chips {
  --chips-edge: var(--chips-line, var(--seg-line));

  display: inline-flex;
  flex: none;
  max-width: 100%;
  height: 28px;
  border: 1px solid var(--chips-edge);
  border-radius: var(--chips-r, 6px);
  background: var(--chips-bg, none);
  overflow: auto hidden;
  scrollbar-width: none;
}

.choice-chips__chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 9px;
  border-radius: var(--chips-opt-r, 0);
  color: var(--f-text);
  font-size: var(--f-size);
  white-space: nowrap;

  & + & {
    border-left: 1px solid var(--chips-edge);
  }

  &:hover {
    --f-label: var(--f-label-hover);

    background: var(--f-hover);
  }

  &:focus-visible {
    @include f.focus(-2px);
  }

  &[aria-pressed='true'] {
    background: var(--f-on-bg);
    box-shadow: inset 0 0 0 1px var(--f-on-line);
    color: var(--f-on-text);
    font-weight: var(--seg-on-weight);
  }

  &:disabled {
    background: none;
    color: var(--f-dis-text);
    cursor: not-allowed;
  }
}

.choice-chips--disabled {
  border-style: dashed;
}

.choice-chips__count {
  @include f.count;

  color: var(--f-label);

  [aria-pressed='true'] > & {
    color: inherit;
  }
}

@media (max-width: 639px) {
  .choice-chips {
    height: var(--f-h-phone);
  }

  .choice-chips__chip {
    height: calc(var(--f-h-phone) - 2px);
    padding: 0 12px;
    font-size: 14px;
  }
}
</style>
