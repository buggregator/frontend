<script lang="ts" setup>
import { computed, nextTick, ref, useId } from 'vue'
import { IconSvg } from '../icon-svg'
import FieldFrame from './field-frame.vue'
import { FieldList, warmUpList } from './lazy-field-list'
import { optionLabel, type FieldOption, type FieldSize, type ListStatus } from './types'

// The closed look and the opening of SelectField and MultiSelect. sm: the
// label inside, before the value; md: above, in the form's frame.
type Props = {
  label: string
  options: FieldOption[]
  picked: string[]
  excluded?: string[]
  multi?: boolean
  canExclude?: boolean
  canType?: boolean
  // What «nothing picked» is called; empty: a value is always picked.
  anyLabel?: string
  size?: FieldSize
  // On (blue, with ×): a filter that narrows. Off for period and sort.
  on?: boolean
  mono?: boolean
  disabled?: boolean
  error?: string
  hint?: string
  status?: ListStatus
}
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<Props>(), {
  excluded: () => [],
  anyLabel: '',
  size: 'sm',
  error: '',
  hint: '',
  status: 'ready'
})
const emit = defineEmits<{ pick: [value: string]; exclude: [value: string]; clear: []; load: [] }>()

const uid = useId()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)

// A picked value the options no longer have stays in the list, to be unpicked.
const list = computed<FieldOption[]>(() => {
  const known = new Set(props.options.map((o) => o.value))
  const lost = [...props.picked, ...props.excluded].filter((v) => v && !known.has(v))
  return [...props.options, ...lost.map((value) => ({ value }))]
})
const nameOf = (value: string) => {
  const option = list.value.find((o) => o.value === value)
  return option ? optionLabel(option) : value
}
const summary = computed(
  () =>
    [...props.picked.map(nameOf), ...props.excluded.map((v) => `not ${nameOf(v)}`)].join(', ') ||
    props.anyLabel.toLowerCase()
)

const show = () => {
  if (props.disabled) return
  open.value = true
  emit('load')
}
const close = (refocus = true) => {
  if (!open.value) return
  open.value = false
  if (refocus) nextTick(() => button.value?.focus())
}
const toggle = () => (open.value ? close() : show())

const pick = (value: string) => {
  emit('pick', value)
  if (!props.multi) close()
}
const clear = () => {
  emit('clear')
  if (!props.multi) close()
  nextTick(() => !open.value && button.value?.focus())
}
</script>

<template>
  <FieldFrame
    v-slot="{ describedBy }"
    :label="size === 'md' ? label : ''"
    :control-id="`${uid}-button`"
    :error="error"
    :hint="hint"
  >
    <span
      ref="root"
      v-bind="$attrs"
      class="picker-field"
      :class="[
        `picker-field--${size}`,
        { 'picker-field--on': on, 'picker-field--error': error, 'picker-field--disabled': disabled }
      ]"
    >
      <button
        :id="`${uid}-button`"
        ref="button"
        type="button"
        class="picker-field__button"
        :class="{ 'picker-field__button--mono': mono }"
        aria-haspopup="listbox"
        :aria-expanded="open"
        :aria-label="summary ? `${label}: ${summary}` : label"
        :aria-describedby="describedBy"
        :disabled="disabled"
        data-test="picker-field"
        @pointerenter="warmUpList"
        @focus="warmUpList"
        @click="toggle"
        @keydown.down.prevent="show"
      >
        <!-- Another face for a button that is no value: «+ Filter». -->
        <slot>
          <span
            v-if="size === 'sm'"
            class="picker-field__label"
          >{{ label }}</span>
          <span
            class="picker-field__value"
            :title="summary"
          >{{ summary }}</span>
          <IconSvg
            v-if="!on"
            class="picker-field__chevron"
            name="chevron-down"
            size="sm"
          />
        </slot>
      </button>
      <button
        v-if="on && anyLabel"
        type="button"
        class="picker-field__clear"
        :aria-label="`Reset ${label}`"
        data-test="picker-field-clear"
        @click="clear"
      >
        <IconSvg
          name="times"
          size="xs"
        />
      </button>
      <FieldList
        v-if="open"
        :label="label"
        :options="list"
        :picked="picked"
        :excluded="excluded"
        :multi="multi"
        :can-exclude="canExclude"
        :can-type="canType"
        :any-label="anyLabel"
        :status="status"
        :anchor="root"
        @pick="pick"
        @exclude="emit('exclude', $event)"
        @clear="clear"
        @retry="emit('load')"
        @close="close"
      />
    </span>
  </FieldFrame>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.picker-field {
  @include f.tokens;

  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  max-width: 100%;
}

.picker-field__button {
  @include f.box;

  &[aria-expanded='true'] {
    background: var(--f-hover);
  }

  &:focus-visible {
    @include f.focus;
  }

  &:disabled {
    @include f.box-disabled;
  }
}

.picker-field__button--mono .picker-field__value {
  @include f.mono;
}

.picker-field__label,
.picker-field__chevron {
  color: var(--f-label);
}

.picker-field:not(.picker-field--on) .picker-field__button:disabled > * {
  color: inherit;
}

.picker-field__value {
  overflow: hidden;
  max-width: 180px;
  // The box's line height of 1 would cut the descenders.
  line-height: 1.4;
  font-weight: 500;
  text-overflow: ellipsis;
}

.picker-field--md {
  width: 100%;

  .picker-field__button {
    @include f.box-md;
  }

  .picker-field__value {
    flex: 1;
    max-width: none;
    font-weight: 400;
  }
}

.picker-field--error .picker-field__button {
  @include f.box-error;
}

.picker-field--on {
  @include f.box-on;

  border: 1px solid var(--f-on-line);
  border-radius: 4px;

  .picker-field__button {
    height: 26px;
    padding-right: 4px;
    border: 0;
    background: none;
    color: inherit;
  }

  .picker-field__label {
    color: inherit;
  }

  .picker-field__value {
    font-weight: 600;
  }
}

.picker-field__clear {
  @include f.clear;

  margin-right: 3px;
}

@media (max-width: 639px) {
  .picker-field--on .picker-field__button {
    height: 42px;
  }
}
</style>
