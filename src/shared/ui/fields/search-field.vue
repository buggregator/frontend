<script lang="ts" setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { usePane } from '../../lib/shell'
import { mountedSearchBoxes, shortcutFor, useKeyHints } from '../../lib/shortcuts'
import { hasCommandModifier, isTextFieldFocused } from '../../lib/use-keyboard-nav'
import { useSettingsStore } from '../../stores'
import { IconSvg } from '../icon-svg'
import { KeyHints } from '../key-hints'

// The search of a page or a panel: «/» goes to it, Esc clears and leaves.
type Props = {
  placeholder?: string
  label?: string
  // false: a secondary filter box; «/» stays with the page's main search.
  shortcut?: boolean
  // No room for the picture of the key; the key works.
  noKey?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: 'Search events...',
  label: 'Search events',
  shortcut: true
})

const model = defineModel<string>({ default: '' })

const settingsStore = useSettingsStore()
const pane = usePane()
const inputRef = ref<HTMLInputElement | null>(null)
const isFocused = ref(false)
const { showInputHints } = useKeyHints()

const focus = () => inputRef.value?.focus()
const clear = () => {
  model.value = ''
  focus()
}

// Keys come from the shortcut registry (group «search»).
const onKeydown = (e: KeyboardEvent) => {
  if (!settingsStore.isSingleKeyShortcutsEnabled || hasCommandModifier(e)) return
  if (shortcutFor('search', e.key) === 'search-focus' && !isTextFieldFocused() && pane?.ownsKey(e) !== false) {
    e.preventDefault()
    focus()
  }
}

const onInputKeydown = (e: KeyboardEvent) => {
  if (shortcutFor('search', e.key) === 'search-clear') {
    clear()
    inputRef.value?.blur()
  }
}

onMounted(() => {
  if (!props.shortcut) return
  document.addEventListener('keydown', onKeydown)
  mountedSearchBoxes.value++
})
onUnmounted(() => {
  if (!props.shortcut) return
  document.removeEventListener('keydown', onKeydown)
  mountedSearchBoxes.value--
})
</script>

<template>
  <div
    class="search-field"
    :class="{ 'search-field--on': model }"
  >
    <IconSvg
      class="search-field__icon"
      name="search"
    />

    <input
      ref="inputRef"
      v-model="model"
      type="text"
      class="search-field__input"
      :placeholder="placeholder"
      :aria-label="label"
      @keydown="onInputKeydown"
      @focus="isFocused = true"
      @blur="isFocused = false"
    >

    <KeyHints
      v-if="showInputHints && isFocused"
      class="search-field__hints"
      :hints="[{ caps: ['Esc'], label: model ? 'clear' : 'leave' }]"
    />

    <kbd
      v-if="shortcut && !noKey && !model && !isFocused"
      class="search-field__shortcut"
      title="Press / to search"
    >/</kbd>

    <button
      v-else-if="model || isFocused"
      type="button"
      class="search-field__clear"
      :tabindex="model ? undefined : -1"
      title="Clear search (Escape)"
      aria-label="Clear search"
      @click="clear"
    >
      <IconSvg
        name="times"
        class="search-field__clear-icon"
      />
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.search-field {
  @include f.box;

  flex: 1;

  &:focus-within {
    @include f.focus;
  }
}

.search-field--on {
  @include f.box-on;

  &:hover {
    background: var(--f-on-bg);
  }
}

.search-field__icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--f-label);

  .search-field--on & {
    color: inherit;
  }
}

.search-field__input {
  @include f.input;
}

.search-field__hints {
  flex: none;
  flex-wrap: nowrap;
}

.search-field__shortcut {
  @include f.mono;

  flex: none;
  padding: 2px 5px;
  border-radius: 3px;
  background: rgb(128 128 128 / 0.24);
  color: var(--text-2);
  font-size: 11px;

  @media (max-width: 639px) {
    display: none;
  }
}

.search-field__clear {
  @include f.clear;

  margin-right: -4px;
}

.search-field__clear-icon {
  width: 14px;
  height: 14px;
}
</style>
