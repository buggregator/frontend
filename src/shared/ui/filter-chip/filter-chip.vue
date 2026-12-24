<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '../icon-svg'

// An active filter, «key = value ✕» or «key ≠ value ✕» (#6628, design #6737).
// A screen reader hears «is» / «is not» for the sign; ✕ removes the filter.
type Props = {
  name: string
  value: string
  not?: boolean
  // «key > value»: a threshold, e.g. «Duration > 1 s» (#9245).
  op?: 'eq' | 'gt'
  // The name of ✕; by default «Remove filter host is anna-mbp».
  removeLabel?: string
}

const props = withDefaults(defineProps<Props>(), { not: false, op: 'eq', removeLabel: undefined })
const emit = defineEmits<{ remove: [] }>()

const sign = computed(() => (props.op === 'gt' ? '>' : props.not ? '≠' : '='))
const spoken = computed(() => (props.op === 'gt' ? 'is over' : props.not ? 'is not' : 'is'))
const removeName = computed(
  () => props.removeLabel ?? `Remove filter ${props.name} ${spoken.value} ${props.value}`
)
</script>

<template>
  <span
    class="filter-chip"
    :class="{ 'filter-chip--not': not }"
  >
    <span class="filter-chip__name">{{ name }}</span>
    <span
      class="filter-chip__op"
      aria-hidden="true"
    >{{ sign }}</span>
    <span class="sr-only">{{ spoken }}</span>
    <span class="filter-chip__value">{{ value }}</span>
    <button
      type="button"
      class="filter-chip__remove"
      :aria-label="removeName"
      @click="emit('remove')"
    >
      <IconSvg
        name="times"
        size="xs"
      />
    </button>
  </span>
</template>

<style lang="scss" scoped>
// Plain CSS with tokens: Tailwind dark variants would double every rule in
// the first-load stylesheet (bundle budget).
.filter-chip {
  --chip-line: var(--tag-line, rgb(var(--gray-500)));
  --chip-bg: var(--tag-bg, #fff);
  --chip-text: rgb(var(--gray-600));
  --chip-strong: rgb(var(--gray-900));
  --chip-hover: rgb(var(--gray-200));
  --chip-neg: var(--kit-err, #b91c1c);
  --chip-focus: var(--f-focus);

  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: var(--chip-h, 26px);
  max-width: 100%;
  padding: 0 3px 0 8px;
  border: 1px solid var(--chip-line);
  border-radius: var(--chip-r, 3px);
  background: var(--chip-bg);
  color: var(--chip-text);
  font: 12px 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-ligatures: none;
  white-space: nowrap;

  .dark & {
    --chip-bg: var(--tag-bg, rgb(var(--gray-900)));
    --chip-text: rgb(var(--gray-400));
    --chip-strong: rgb(var(--gray-100));
    --chip-hover: var(--chip-over, rgb(var(--gray-800)));
    --chip-neg: var(--kit-err, #fca5a5);
  }
}

.filter-chip__value {
  min-width: 0;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--chip-strong);
  font-weight: 600;
}

.filter-chip--not .filter-chip__op {
  color: var(--chip-neg);
  font-weight: 700;
}

.filter-chip__remove {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 3px;
  font-size: 11px;
  color: var(--chip-text);

  &:hover {
    background: var(--chip-hover);
    color: var(--chip-strong);
  }

  &:focus-visible {
    outline: 2px solid var(--chip-focus);
    outline-offset: 0;
  }
}

/* Phone: finger room. */
@media (max-width: 639px) {
  .filter-chip {
    height: 36px;
  }

  .filter-chip__remove {
    width: 36px;
    height: 34px;
  }
}
</style>
