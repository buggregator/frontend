<script lang="ts" setup>
import { computed, ref } from 'vue'
import { SearchField } from '@/shared/ui'
import type { FoundFunction } from './types'

// Finds a function of the profile by a part of its name. Enter takes the first.
type Props = {
  find: (part: string) => FoundFunction[]
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: [id: string] }>()

const MAX = 12
const root = ref<HTMLElement>()
const query = ref('')
const isOpen = ref(false)
const found = computed(() => (query.value.trim() ? props.find(query.value.trim().toLowerCase()).slice(0, MAX) : []))

const select = (id: string) => {
  isOpen.value = false
  query.value = ''
  emit('select', id)
}
// Enter on the field's × clears it, it does not search.
const onEnter = (e: KeyboardEvent) => {
  if (e.target instanceof HTMLInputElement && found.value.length) select(found.value[0].id)
}
const onFocusOut = (e: FocusEvent) => {
  if (!root.value?.contains(e.relatedTarget as Node | null)) isOpen.value = false
}
</script>

<template>
  <div
    ref="root"
    class="function-search"
    @focusin="isOpen = true"
    @focusout="onFocusOut"
  >
    <SearchField
      v-model="query"
      :shortcut="false"
      placeholder="Function"
      label="Find a function"
      @keydown.enter="onEnter"
      @keydown.esc="isOpen = false"
    />
    <!-- Safari on a Mac gives a pressed button no focus: the list would close before the click. -->
    <div
      v-if="isOpen && query.trim()"
      class="function-search__list"
      @mousedown.prevent
    >
      <button
        v-for="item in found"
        :key="item.id"
        type="button"
        class="function-search__item"
        @click="select(item.id)"
      >
        <span class="function-search__name">{{ item.name }}</span>
        <span class="function-search__note">{{ item.note }}</span>
      </button>
      <p
        v-if="!found.length"
        class="function-search__none"
        role="status"
      >
        No such function here
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.function-search {
  position: relative;
  flex: 1 1 180px;
  min-width: 140px;
  max-width: 280px;
}

.function-search__list {
  position: absolute;
  z-index: 5;
  top: calc(100% + 4px);
  left: 0;
  width: max(100%, 280px);
  max-height: 260px;
  padding: 4px;
  overflow-y: auto;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--card);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
}

.function-search__item {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 5px 8px;
  border-radius: 5px;
  color: var(--text);
  font-size: 12.5px;
  text-align: left;

  &:hover,
  &:focus-visible {
    background: var(--field);
  }
}

.function-search__name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.function-search__note {
  @apply font-mono;

  flex: none;
  color: var(--text-2);
  font-size: 12px;
}

.function-search__none {
  padding: 5px 8px;
  color: var(--text-2);
  font-size: 12.5px;
}
</style>
