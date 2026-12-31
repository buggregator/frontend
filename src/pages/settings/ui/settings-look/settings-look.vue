<script lang="ts">
// Another look may bring another shell, and the page is then made anew within
// the same update: the focus goes back to the picked look.
let hadFocus = false
</script>

<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { SETTINGS_ITEMS } from '@/shared/constants/settings-catalog'
import { LOOK_PREVIEWS, useLookStore } from '@/shared/stores'
import { IconSvg } from '@/shared/ui'
import { LOOK_OPTIONS } from '../../lib/look-options'
import { SettingsRow } from '../settings-row'

// The one place outside the shells that may know the look: it is chosen here.
const lookStore = useLookStore()
const { look } = storeToRefs(lookStore)

const group = ref<HTMLElement | null>(null)
onMounted(() => {
  if (hadFocus) group.value?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
})
onBeforeUnmount(() => {
  hadFocus = !!group.value?.contains(document.activeElement)
  // Leaving Settings for another page: nothing to give back later.
  nextTick(() => (hadFocus = false))
})
</script>

<template>
  <SettingsRow :item="SETTINGS_ITEMS.look">
    <template #extra>
      <div
        ref="group"
        class="looks"
        role="group"
        :aria-label="SETTINGS_ITEMS.look.label"
      >
        <button
          v-for="option in LOOK_OPTIONS"
          :key="option.value"
          type="button"
          class="looks__option"
          :aria-pressed="option.value === look"
          :data-test="`look-${option.value}`"
          @click="lookStore.setLook(option.value)"
        >
          <svg
            class="looks__picture"
            viewBox="0 0 120 72"
            aria-hidden="true"
          >
            <rect
              v-for="([x, y, width, height, fill], i) in option.picture"
              :key="i"
              v-bind="{ x, y, width, height, fill }"
            />
          </svg>
          <span class="looks__name">
            {{ option.label }}
            <span
              v-if="LOOK_PREVIEWS.includes(option.value)"
              class="looks__preview"
            >Preview</span>
            <IconSvg
              v-if="option.value === look"
              name="check"
              size="sm"
              class="looks__check"
            />
          </span>
          <span class="looks__hint">{{ option.hint }}</span>
        </button>
      </div>
    </template>
  </SettingsRow>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.looks {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;

  @media (max-width: 639px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.looks__option {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--card-r);
  color: var(--f-text);
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    @include f.focus;
  }

  &[aria-pressed='true'] {
    border-color: var(--f-on-line);
    background: var(--f-on-bg);
    box-shadow: inset 0 0 0 1px var(--f-on-line);
    color: var(--f-on-text);
  }

  // One look per row on a phone: the picture beside the words.
  @media (max-width: 639px) {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    align-content: center;
    column-gap: 12px;
  }
}

.looks__picture {
  width: 100%;
  border-radius: 4px;

  @media (max-width: 639px) {
    grid-row: span 2;
  }
}

.looks__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

.looks__preview {
  padding: 0 5px;
  border: 1px solid currentColor;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
}

.looks__check {
  margin-left: auto;
}

.looks__hint {
  font-size: 12px;
  line-height: 1.4;
}
</style>
