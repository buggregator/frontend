<script lang="ts" setup>
import { computed, ref } from 'vue'
import { SegmentedControl } from '../../segmented-control'
import ChoiceChips from '../choice-chips.vue'
import MultiSelect from '../multi-select.vue'
import PickerField from '../picker-field.vue'
import SelectField from '../select-field.vue'
import { formatCount, optionLabel, type FieldOption } from '../types'
import { stateOf, type BarFilter, type FilterState } from './types'
import type { BarFold } from './use-bar-fold'

// One filter of the bar as its field. On a phone every one is a field that
// opens a sheet: a row of chips does not fit there. `fold`: what the line has
// no room for.
const props = defineProps<{ filter: BarFilter; phone?: boolean; fold?: BarFold }>()
const emit = defineEmits<{ change: [state: FilterState]; load: [] }>()

const state = computed(() => stateOf(props.filter))
const set = (patch: Partial<FilterState>) => emit('change', { ...state.value, ...patch })

const kind = computed(() => {
  const { kind: own, options } = props.filter
  const isField =
    props.phone ||
    (own === 'source' && props.fold?.sourceField) ||
    (own === 'choice' && props.fold?.choiceField && options.length > 2)
  if (!isField) return own
  return { source: 'select', choice: 'multi', select: 'select', multi: 'multi' }[own]
})
const anyLabel = computed(() => {
  if (props.filter.required) return ''
  return props.filter.kind === 'source' ? 'All' : 'Any'
})
// Without room for the numbers they are in the tooltips.
const plain = <T extends FieldOption>(o: T): T =>
  props.fold?.noCounts && o.count != null ? { ...o, count: null, title: formatCount(o.count) } : o
const chips = computed(() => props.filter.options.map(plain))
// «All» first; a filter with two values (a shared link) presses none.
const segments = computed(() =>
  [
    ...(props.filter.required
      ? []
      : [{ value: '', label: 'All', count: props.filter.allCount }]),
    ...props.filter.options.map((o) => ({ value: o.value, label: optionLabel(o), count: o.count }))
  ].map(plain)
)
const segment = computed(() => {
  const { value } = props.filter
  return value.length > 1 ? '\0' : (value[0] ?? '')
})
const one = (value: string) => set({ value: value ? [value] : [] })

const root = ref<HTMLElement | null>(null)
defineExpose({ open: () => root.value?.querySelector('button')?.click() })
</script>

<template>
  <div
    ref="root"
    class="bar-filter"
    :data-filter="filter.id"
    :data-test="`filter-${filter.id}`"
  >
    <SegmentedControl
      v-if="kind === 'source'"
      :model-value="segment"
      :options="segments"
      :label="filter.label"
      size="sm"
      :test-prefix="filter.testPrefix"
      @update:model-value="one"
    />
    <ChoiceChips
      v-else-if="kind === 'choice'"
      :model-value="filter.value"
      :options="chips"
      :label="filter.label"
      :test-prefix="filter.testPrefix"
      @update:model-value="set({ value: $event })"
    />
    <SelectField
      v-else-if="kind === 'select' && filter.value.length < 2"
      :model-value="filter.value[0] ?? ''"
      :options="filter.options"
      :label="filter.label"
      :any-label="anyLabel"
      :filter="!filter.required"
      :status="filter.status"
      @update:model-value="one"
      @load="emit('load')"
    />
    <!-- Two sources from a shared link: both are named, a pick leaves one. -->
    <PickerField
      v-else-if="kind === 'select'"
      :options="filter.options"
      :label="filter.label"
      :picked="filter.value"
      :any-label="anyLabel"
      on
      @pick="one"
      @clear="one('')"
      @load="emit('load')"
    />
    <MultiSelect
      v-else
      :model-value="filter.value"
      :excluded="filter.not"
      :options="filter.options"
      :label="filter.label"
      :single="filter.single"
      :can-exclude="filter.canExclude"
      :can-type="filter.canType"
      :status="filter.status"
      @change="emit('change', $event)"
      @load="emit('load')"
    />
  </div>
</template>

<style lang="scss" scoped>
.bar-filter {
  display: flex;
  flex: none;
  min-width: 0;
  max-width: 100%;
}
</style>
