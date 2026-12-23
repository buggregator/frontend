<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, ref } from 'vue'
import { copyTextToClipboard } from '../../../lib/clipboard'
import { showToast } from '../../../lib/use-keyboard-nav'
import { useSettingsStore } from '../../../stores'
import { IconSvg } from '../../icon-svg'
import PickerField from '../picker-field.vue'
import SearchField from '../search-field.vue'
import BarFilterField from './bar-filter-field.vue'
import { OFF, isFilterOn, type BarFilter, type BarPatch, type FilterState } from './types'
import { useFilterKeys } from './use-filter-keys'
import { useFilterReset } from './use-filter-reset'

// The filter bar of every list (#11754 A): search, period and Listening
// (#end) on the first line; the page's filters, «+ Filter» and Reset on the
// second. One filter: one line. On a phone the filters are a strip that
// scrolls sideways, those that are on first.
// The page keeps the state: every change comes as one `apply`.
type Props = {
  // «logs», «traces»: what the bar filters.
  label: string
  filters: BarFilter[]
  search?: string
  placeholder?: string
  // Copy a link to the selection, beside Reset.
  copyLink?: boolean
  // The page does not keep its search in the address.
  searchNotInLink?: boolean
}
const props = withDefaults(defineProps<Props>(), { search: undefined, placeholder: 'Search' })
const emit = defineEmits<{
  apply: [patch: BarPatch]
  'update:search': [text: string]
  load: [id: string]
}>()

const isPhone = useMediaQuery('(max-width: 639px)')
const settings = useSettingsStore()
const line = ref<HTMLElement | null>(null)

// Rare filters taken out of «+ Filter».
const added = ref<string[]>([])

const apply = (patch: BarPatch) => emit('apply', patch)
const { active, count, undo, reset, restore } = useFilterReset(
  () => props.filters,
  () => props.search ?? '',
  apply
)
const change = (id: string, state: FilterState) => {
  undo.value = null
  // A rare filter that is turned off keeps its place (and the focus) until Reset.
  if (!added.value.includes(id)) added.value = [...added.value, id]
  apply({ filters: { [id]: state } })
}
// One button for «Reset» and «Bring filters back»: the focus stays on it.
const resetButton = ref<HTMLButtonElement | null>(null)
const resetAll = () => {
  const focused = document.activeElement
  const filter = focused?.closest<HTMLElement>('[data-filter]')
  const isGoing =
    focused?.matches('[data-test="picker-field-clear"]') ||
    props.filters.some((f) => f.rare && f.id === filter?.dataset.filter)
  if (line.value?.contains(focused) && isGoing) resetButton.value?.focus()
  added.value = []
  reset()
}
const { onBarKey } = useFilterKeys(line, { reset: resetAll, clear: (id) => change(id, OFF) })

// ---- «+ Filter» ---------------------------------------------------------------
const isHidden = (f: BarFilter) => !!f.rare && !isFilterOn(f) && !added.value.includes(f.id)
const rare = computed(() =>
  props.filters.filter(isHidden).map((f) => ({ value: f.id, label: f.label, hint: f.hint }))
)
const hasRare = computed(() => props.filters.some((f) => f.rare))
const fields = ref<InstanceType<typeof BarFilterField>[]>([])
const add = async (id: string) => {
  added.value = [...added.value, id]
  await nextTick()
  // Its values open at once: picking the field was the first half.
  fields.value.find((f) => (f.$el as HTMLElement).dataset.filter === id)?.open()
}

const ORDER = ['source', 'choice', 'select', 'multi']
const place = (f: BarFilter) => (f.rare ? ORDER.length : Math.min(ORDER.indexOf(f.kind), 2))
const shown = computed(() => {
  const list = props.filters.filter((f) => !isHidden(f)).sort((a, b) => place(a) - place(b))
  return isPhone.value ? list.sort((a, b) => Number(isFilterOn(b)) - Number(isFilterOn(a))) : list
})
const isOneLine = computed(() => !isPhone.value && props.filters.length < 2)

// A link to a search alone is offered only where the address has it.
const canCopy = computed(
  () => props.copyLink && (props.searchNotInLink ? active.value.length : count.value) > 0
)
const copied = computed(() =>
  props.searchNotInLink && props.search?.trim()
    ? 'Link copied, without the search text'
    : 'Link to this filter copied'
)
const copy = () =>
  copyTextToClipboard(window.location.href)
    .then(() => showToast(copied.value))
    .catch(() => showToast('Could not copy the link'))
</script>

<template>
  <div
    class="filter-bar"
    :class="{ 'filter-bar--one-line': isOneLine }"
    role="search"
    :aria-label="`Filter ${label}`"
    data-test="filter-bar"
  >
    <SearchField
      v-if="search !== undefined"
      class="filter-bar__search"
      :model-value="search"
      :placeholder="placeholder"
      :label="`Search ${label}`"
      @update:model-value="emit('update:search', $event)"
    />
    <div class="filter-bar__end">
      <slot name="end" />
    </div>
    <div ref="line" class="filter-bar__line" @keydown="onBarKey">
      <slot name="lead" />
      <BarFilterField
        v-for="f in shown"
        ref="fields"
        :key="f.id"
        :filter="f"
        :phone="isPhone"
        @change="change(f.id, $event)"
        @load="emit('load', f.id)"
      />
      <div
        v-if="hasRare && rare.length"
        class="filter-bar__more"
        data-filter=""
        data-test="filter-more"
      >
        <PickerField
          label="Add filter"
          :options="rare"
          :picked="[]"
          @load="emit('load', '')"
          @pick="add"
        >
          <IconSvg name="plus" size="xs" /> Filter
        </PickerField>
      </div>
      <div class="filter-bar__actions">
        <button
          v-if="count || undo"
          ref="resetButton"
          type="button"
          class="filter-bar__link"
          :data-test="count ? 'filter-reset' : 'filter-restore'"
          @click="count ? resetAll() : restore()"
        >
          <IconSvg name="undo" size="sm" />
          <template v-if="count">
            Reset {{ count }} {{ count === 1 ? 'filter' : 'filters' }}
            <kbd
              v-if="settings.isSingleKeyShortcutsEnabled"
              class="filter-bar__key"
              aria-hidden="true"
              >Shift R</kbd
            >
          </template>
          <template v-else> Bring filters back </template>
        </button>
        <button
          v-if="canCopy"
          type="button"
          class="filter-bar__link"
          data-test="filter-copy-link"
          @click="copy"
        >
          <IconSvg name="copy" size="sm" />
          Copy link
        </button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.filter-bar__search {
  flex: 1 1 240px;
  min-width: 200px;
}

.filter-bar__end {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.filter-bar__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-basis: 100%;

  .filter-bar--one-line & {
    flex-basis: auto;
    order: 1;
  }
}

.filter-bar--one-line .filter-bar__end {
  order: 2;
}

.filter-bar__actions {
  display: flex;
  flex: none;

  &:empty {
    display: none;
  }
}

.filter-bar__link {
  @include f.link;
}

.filter-bar__key {
  @include f.mono;

  padding: 1px 5px;
  border-radius: 3px;
  background: rgb(128 128 128 / 0.24);
  color: var(--f-label);
  font-size: 11px;
}

@media (max-width: 639px) {
  .filter-bar__search {
    flex: 1 1 0;
    min-width: 0;
  }

  // The strip runs to the edges of the page; what is cut shows there is more.
  .filter-bar__line {
    flex-wrap: nowrap;
    margin: 0 -12px;
    padding: 2px 12px;
    flex-basis: calc(100% + 24px);
    overflow-x: auto;
    scrollbar-width: none;

    > * {
      flex: none;
    }
  }

  .filter-bar__key {
    display: none;
  }
}
</style>
