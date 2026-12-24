<script lang="ts" setup>
import { computed, ref } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { IconSvg, type IconName } from '../icon-svg'

// The one button of the app: an action with a word, or an icon alone.
// `primary`: the main action, one in a place. `quiet`: no ground until the
// pointer is over it. `danger`: deletes or stops something;
// `danger-fill`: the same as the main action of a dialog.
// With `href` or `to` it is a link that looks the same.
type Props = {
  variant?: 'plain' | 'primary' | 'quiet' | 'danger' | 'danger-fill'
  // sm: beside the title of a payload; md: bars, cards and panels; form: under a form or in a dialog; lg: the one
  // button of an empty page.
  size?: 'sm' | 'md' | 'form' | 'lg'
  icon?: IconName
  // Drawn full: the star of an event in favorites.
  iconFilled?: boolean
  // The icon alone: the label is its name and its tooltip.
  iconOnly?: boolean
  label?: string
  // Chosen, for a button that turns something on.
  pressed?: boolean
  // At work: keeps the focus and takes no second click.
  busy?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
  href?: string
  to?: RouteLocationRaw
}
const props = withDefaults(defineProps<Props>(), {
  variant: 'plain',
  size: 'md',
  type: 'button',
  pressed: undefined
})

const root = ref<HTMLElement | { $el: HTMLElement } | null>(null)
defineExpose({
  focus: () => {
    const el = root.value && '$el' in root.value ? root.value.$el : root.value
    el?.focus()
  }
})

const tag = computed(() => (props.to ? RouterLink : props.href ? 'a' : 'button'))
const target = computed(() => {
  const off = { 'aria-disabled': props.disabled || undefined }
  if (props.to) return { to: props.to, ...off }
  if (props.href) return { href: props.href, ...off }
  return { type: props.type, disabled: props.disabled }
})
const onClick = (event: Event) => {
  if (!props.busy && !props.disabled) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
</script>

<template>
  <component
    :is="tag"
    v-bind="target"
    ref="root"
    class="app-button"
    :class="[`app-button--${variant}`, `app-button--${size}`, { 'app-button--icon': iconOnly }]"
    :aria-label="iconOnly ? label : undefined"
    :title="iconOnly ? label : undefined"
    :aria-pressed="pressed"
    :aria-busy="busy || undefined"
    @click.capture="onClick"
  >
    <IconSvg
      v-if="icon"
      class="app-button__icon"
      :name="icon"
      :filled="iconFilled"
    />
    <slot v-if="!iconOnly">
      {{ label }}
    </slot>
  </component>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

// A button that is off does not answer the pointer. In :where(), so it adds no weight.
$on: ":not(:disabled, [aria-disabled='true'])";

// The roles (--btn-*) are in index.css.
.app-button {
  --icon-accent: var(--btn-accent, currentColor);

  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: var(--btn-gap, 4px);
  height: 28px;
  padding: 0 var(--btn-pad, 12px);
  border: var(--btn-edge, 1px) solid var(--btn-line);
  border-radius: var(--f-r);
  background: var(--btn-bg);
  color: var(--btn-text);
  font-size: var(--f-size);
  font-weight: var(--btn-weight, 500);
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;

  &:hover:where(#{$on}) {
    background: var(--btn-hover);
    opacity: 1;
  }

  &:focus-visible {
    @include f.focus(2px);

    border-radius: var(--f-r);
  }

  &:disabled,
  &[aria-disabled='true'] {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &[aria-busy='true'] {
    cursor: progress;
  }

  // The hit area is taller than the button.
  &::before {
    content: '';
    position: absolute;
    inset: -4px 0;
  }

  @media (max-width: 639px) {
    min-width: var(--f-h-phone);
    height: var(--f-h-phone);

    &::before {
      inset: calc((var(--f-h-phone) - 44px) / 2) 0;
    }
  }
}

.app-button__icon {
  flex: none;
  width: 14px;
  height: 14px;
}

@media (min-width: 640px) {
  .app-button--form {
    height: var(--btn-h-form, 32px);
  }

  .app-button--lg {
    height: 36px;
  }
}

// Smaller and without an edge in today's look only: the brand kit has one size.
.app-button--sm {
  height: var(--btn-h-sm, 1.6rem);
  padding: 0 var(--btn-pad, 8px);
  border-width: 0;
  font-size: var(--btn-size-sm, 0.7rem);

  &.app-button--plain {
    color: var(--btn-text-sm);

    // Today the ground stays under the pointer, only the word gets stronger.
    &:hover:not([aria-pressed='true']):where(#{$on}) {
      background: var(--btn-hover-sm, var(--btn-bg));
      color: var(--btn-text);
    }
  }

  @media (max-width: 639px) {
    min-width: 0;
    height: var(--btn-h-sm-phone, 1.6rem);
  }
}

.app-button--lg {
  padding: 0 16px;
  border-radius: var(--btn-r-lg, 4px);
  font-size: 14px;
}

.app-button--primary {
  --icon-accent: currentColor;

  border-color: rgb(var(--blue-600));
  background: rgb(var(--blue-600));
  color: #fff;

  &:hover:where(#{$on}) {
    background: rgb(var(--blue-700));
  }

  &:active:where(#{$on}) {
    background: rgb(var(--blue-800));
  }
}

.app-button--danger-fill {
  --icon-accent: currentColor;

  border-color: transparent;
  background: var(--kit-err-fill, #c81e3e);
  color: #fff;

  &:hover:where(#{$on}) {
    background: var(--kit-err-fill-hover, #a81733);
  }
}

.app-button--quiet {
  border-color: transparent;
  background: transparent;
  color: var(--btn-quiet-text, var(--btn-text));

  &:hover:where(#{$on}) {
    background: var(--btn-quiet-hover, var(--btn-hover));
    color: var(--btn-text);
  }
}

.app-button--danger {
  border-color: var(--btn-bad-line, var(--btn-bad));
  background: var(--btn-bad-bg, transparent);
  color: var(--btn-bad-text, var(--btn-bad));

  &:hover:where(#{$on}) {
    --icon-accent: currentColor;

    background: var(--btn-bad-hover);
    color: var(--btn-bad);
  }
}

.app-button--icon {
  --icon-accent: currentColor;

  width: var(--btn-icon, 28px);
  height: var(--btn-icon, 28px);
  padding: 0;
  border-color: transparent;
  background: transparent;
  color: var(--btn-icon-text);

  &:hover:where(#{$on}) {
    background: var(--btn-quiet-hover, var(--btn-hover));
    color: var(--btn-text);
  }

  &.app-button--danger:hover:where(#{$on}) {
    background: var(--btn-bad-hover);
    color: var(--btn-bad);
  }

  &.app-button--form {
    width: var(--btn-icon, 32px);
    height: var(--btn-icon, 32px);
  }

  @media (max-width: 639px) {
    &,
    &.app-button--form {
      width: var(--f-h-phone);
      height: var(--f-h-phone);
    }
  }
}

.app-button[aria-pressed='true'] {
  background: var(--f-on-bg);
  color: var(--f-on-text);
}
</style>
