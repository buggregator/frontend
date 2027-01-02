<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, ref } from 'vue'
import { copyTextToClipboard } from '../../../lib/clipboard'
import { plainCountOf } from '../../../lib/formats/count-text'
import { showToast } from '../../../lib/use-keyboard-nav'
import { useEventsStore } from '../../../stores'
import { IconSvg } from '../../icon-svg'
import PickerField from '../picker-field.vue'
import SearchField from '../search-field.vue'
import { optionLabel, type FieldOption } from '../types'
import BarFilterField from './bar-filter-field.vue'
import { OFF, isFilterOn, type BarFilter, type BarPatch, type FilterState } from './types'
import { foldAt, useBarFold } from './use-bar-fold'
import { useFilterKeys } from './use-filter-keys'
import { useFilterReset } from './use-filter-reset'

// The filter bar of every list: one line under the page header (#11898) —
// search, the page's filters, «+ Filter», Reset, Copy link; at the right end,
// where they never move, the view switch (#view) and the period (#end). What
// does not fit folds, see use-bar-fold. On a phone: search and period, then
// the filters as a strip that scrolls sideways, those that are on first.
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
const events = useEventsStore()
const bar = ref<HTMLElement | null>(null)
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
  picked.value = ''
  reset()
}
const { onBarKey } = useFilterKeys(line, { reset: resetAll, clear: (id) => change(id, OFF) })

// ---- «+ Filter» ---------------------------------------------------------------
const isHidden = (f: BarFilter) => !!f.rare && !isFilterOn(f) && !added.value.includes(f.id)
const ORDER = ['source', 'choice', 'select', 'multi']
const place = (f: BarFilter) => (f.rare ? ORDER.length : Math.min(ORDER.indexOf(f.kind), 2))
const shown = computed(() => {
  const list = props.filters.filter((f) => !isHidden(f)).sort((a, b) => place(a) - place(b))
  return isPhone.value ? list.sort((a, b) => Number(isFilterOn(b)) - Number(isFilterOn(a))) : list
})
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

// ---- one line -------------------------------------------------------------------
// The filter picked last from «+ Filter»: the last one to fold back.
const picked = ref('')
const { step, isWide, settle } = useBarFold({
  bar,
  filters: () => shown.value,
  content: () =>
    JSON.stringify([
      shown.value.map((f) => [f.id, f.value, f.not, f.allCount, f.options.length > 12 || f.options]),
      picked.value,
      props.search === undefined,
      count.value,
      !!undo.value,
      canCopy.value
    ]),
  isOff: () => isPhone.value
})
const fold = computed(() => foldAt(step.value, shown.value, picked.value))
const isFolded = (f: BarFilter) => fold.value.folded.includes(f.id)
const inLine = computed(() => shown.value.filter((f) => !isFolded(f)))
const foldedOn = computed(() => shown.value.filter((f) => isFolded(f) && isFilterOn(f)))

const valuesOf = (f: BarFilter) => {
  const nameOf = (value: string) => {
    const option = f.options.find((o) => o.value === value)
    return option ? optionLabel(option) : value
  }
  return [...f.value.map(nameOf), ...(f.not ?? []).map((v) => `not ${nameOf(v)}`)].join(', ')
}
const more = computed<FieldOption[]>(() => {
  const off = [...props.filters.filter(isHidden), ...shown.value.filter((f) => isFolded(f) && !isFilterOn(f))]
  const group = foldedOn.value.length > 0
  return [
    ...foldedOn.value.map((f) => ({
      value: f.id,
      label: `${f.label}: ${valuesOf(f)}`,
      group: 'On now',
      canRemove: true
    })),
    ...off.map((f) => ({
      value: f.id,
      label: f.label,
      hint: f.hint,
      ...(group && { group: 'Add a filter' })
    }))
  ]
})
const fields = ref<InstanceType<typeof BarFilterField>[]>([])
const add = async (id: string) => {
  if (!added.value.includes(id)) added.value = [...added.value, id]
  picked.value = id
  await nextTick()
  await settle()
  // Its values open at once: picking the field was the first half.
  fields.value.find((f) => (f.$el as HTMLElement).dataset.filter === id)?.open()
}
</script>

<template>
  <div
    ref="bar"
    class="filter-bar"
    :class="{
      'filter-bar--wide': isWide,
      'filter-bar--narrow': fold.narrow,
      'filter-bar--tight': fold.tight,
      'filter-bar--paused': events.isPaused
    }"
    role="search"
    :aria-label="`Filter ${label}`"
    :data-fold="step"
    data-test="filter-bar"
  >
    <SearchField
      v-if="search !== undefined"
      class="filter-bar__search"
      :class="{ 'filter-bar__search--short': fold.noCounts }"
      :model-value="search"
      :placeholder="placeholder"
      :label="`Search ${label}`"
      :no-key="fold.noCounts"
      @update:model-value="emit('update:search', $event)"
    />
    <div
      v-if="isPhone"
      class="filter-bar__end"
    >
      <slot name="end" />
    </div>
    <div
      ref="line"
      class="filter-bar__line"
      @keydown="onBarKey"
    >
      <BarFilterField
        v-for="f in inLine"
        ref="fields"
        :key="f.id"
        :filter="f"
        :phone="isPhone"
        :fold="fold"
        @change="change(f.id, $event)"
        @load="emit('load', f.id)"
      />
      <div
        v-if="more.length"
        class="filter-bar__more"
        data-filter=""
        data-test="filter-more"
      >
        <PickerField
          :label="foldedOn.length ? `Filters, ${foldedOn.length} more on` : 'Add filter'"
          :options="more"
          :picked="[]"
          :on="foldedOn.length > 0"
          @load="emit('load', '')"
          @pick="add"
          @remove="change($event, OFF)"
        >
          <IconSvg
            name="plus"
            size="xs"
          />
          {{ foldedOn.length ? `${foldedOn.length} more on` : 'Filter' }}
        </PickerField>
      </div>
      <div
        v-if="count || undo || canCopy"
        class="filter-bar__actions"
      >
        <button
          v-if="count || undo"
          ref="resetButton"
          type="button"
          class="filter-bar__link"
          :aria-label="count ? `Reset ${plainCountOf(count, 'filter')}` : undefined"
          :title="count ? 'Reset all filters (Shift R)' : undefined"
          :data-test="count ? 'filter-reset' : 'filter-restore'"
          @click="count ? resetAll() : restore()"
        >
          <IconSvg
            name="undo"
            size="sm"
          />
          <template v-if="!count">
            Bring filters back
          </template>
          <template v-else>
            Reset{{ fold.noCounts ? '' : ` ${count}` }}
          </template>
        </button>
        <button
          v-if="canCopy"
          type="button"
          class="filter-bar__link"
          aria-label="Copy link"
          title="Copy a link to this list"
          data-test="filter-copy-link"
          @click="copy"
        >
          <IconSvg
            name="copy"
            size="sm"
          />
          <template v-if="!fold.noCounts">
            Copy link
          </template>
        </button>
      </div>
      <slot
        v-if="isPhone"
        name="view"
        icons
      />
    </div>
    <template v-if="!isPhone">
      <div class="filter-bar__end">
        <slot
          name="view"
          :icons="fold.viewIcons"
        />
        <slot name="end" />
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

// 45 px with its lower edge, on every page. Stays in sight while a page scrolls.
.filter-bar {
  --field-value-max: 160px;

  @apply bg-white dark:bg-gray-800;
  @apply border-b border-gray-200 dark:border-gray-700;

  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 16px;

  @media (min-width: 640px) {
    height: 45px;
    // Its fields never push the page wider. Not a query container: floating-ui
    // would take it for the origin of the fixed lists inside, browsers do not.
    contain: inline-size;
  }
}

.filter-bar--narrow {
  --field-value-max: 96px;
}

.filter-bar--paused {
  border-bottom: 2px solid var(--pause-line);
}

.filter-bar__search {
  flex: none;
  width: 280px;

  .filter-bar--wide & {
    width: 320px;
  }
}

.filter-bar__search.filter-bar__search--short {
  width: 240px;

  .filter-bar--narrow & {
    width: 200px;
  }
}

.filter-bar--tight .filter-bar__search {
  flex: 0 1 200px;
  min-width: 100px;
}

.filter-bar__end {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;

  &:empty {
    display: none;
  }
}

.filter-bar__line {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.filter-bar__actions {
  display: flex;
  flex: none;
}

.filter-bar__link {
  @include f.link;
}

@media (max-width: 639px) {
  .filter-bar {
    flex-wrap: wrap;
    padding: 4px 12px 6px;
  }

  .filter-bar__search,
  .filter-bar__search.filter-bar__search--short {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }

  // The strip runs to the edges of the page; what is cut shows there is more.
  .filter-bar__line {
    flex: 0 0 calc(100% + 24px);
    margin: 0 -12px;
    padding: 2px 12px;
    overflow-x: auto;
    scrollbar-width: none;

    &:empty {
      display: none;
    }
  }

  .filter-bar__line > :deep(*) {
    flex: none;
  }
}
</style>
