<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, ref, watch } from 'vue'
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

const apply = (patch: BarPatch) => emit('apply', patch)
const { count, undo, reset, restore } = useFilterReset(
  () => props.filters,
  () => props.search ?? '',
  apply
)
const change = (id: string, state: FilterState) => {
  undo.value = null
  apply({ filters: { [id]: state } })
}
const { onBarKey } = useFilterKeys(line, { reset, clear: (id) => change(id, OFF) })

// ---- «+ Filter» ---------------------------------------------------------------
const added = ref<string[]>([])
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
watch(count, (n) => !n && (added.value = []))

const ORDER = ['source', 'choice', 'select', 'multi']
const place = (f: BarFilter) => (f.rare ? ORDER.length : Math.min(ORDER.indexOf(f.kind), 2))
const shown = computed(() => {
  const list = props.filters.filter((f) => !isHidden(f)).sort((a, b) => place(a) - place(b))
  return isPhone.value ? list.sort((a, b) => Number(isFilterOn(b)) - Number(isFilterOn(a))) : list
})
const isOneLine = computed(() => !isPhone.value && props.filters.length < 2)

const copy = () =>
  copyTextToClipboard(window.location.href)
    .then(() => showToast('Link to this filter copied'))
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
    <div
      ref="line"
      class="filter-bar__line"
      @keydown="onBarKey"
    >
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
          <IconSvg
            name="plus"
            size="xs"
          /> Filter
        </PickerField>
      </div>
      <div class="filter-bar__actions">
        <button
          v-if="count"
          type="button"
          class="filter-bar__link"
          data-test="filter-reset"
          @click="reset"
        >
          <IconSvg
            name="undo"
            size="sm"
          />
          Reset {{ count }} {{ count === 1 ? 'filter' : 'filters' }}
          <kbd
            v-if="settings.isSingleKeyShortcutsEnabled"
            class="filter-bar__key"
            aria-hidden="true"
          >Shift R</kbd>
        </button>
        <button
          v-else-if="undo"
          type="button"
          class="filter-bar__link"
          data-test="filter-restore"
          @click="restore"
        >
          <IconSvg
            name="undo"
            size="sm"
          />
          Bring filters back
        </button>
        <button
          v-if="copyLink && count"
          type="button"
          class="filter-bar__link"
          data-test="filter-copy-link"
          @click="copy"
        >
          <IconSvg
            name="copy"
            size="sm"
          />
          Copy link
        </button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.filter-bar {
  @include f.tokens;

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
