<script lang="ts" setup>
import { computed } from 'vue'
import type { GenAIStats } from '@/entities/genai'
import { SelectField } from '@/shared/ui'
import { FilterBar, type BarPatch } from '@/shared/ui/fields/filter-bar'
import { barFiltersOf, LLM_WINDOWS, patchOf, type LlmFilters } from '../../lib'

// The filter bar of the page. The values of its lists come from the totals.
const props = defineProps<{ filters: LlmFilters; totals: GenAIStats | null }>()
const emit = defineEmits<{ change: [patch: Partial<LlmFilters>] }>()
const search = defineModel<string>('search', { required: true })

const barFilters = computed(() => barFiltersOf(props.filters, props.totals))
const apply = (patch: BarPatch) =>
  emit('change', {
    ...patchOf(patch.filters),
    ...(patch.search !== undefined && { q: patch.search.trim() })
  })
</script>

<template>
  <FilterBar
    v-model:search="search"
    label="LLM calls"
    placeholder="Search prompts, answers, errors"
    :filters="barFilters"
    copy-link
    @apply="apply"
  >
    <template #end>
      <SelectField
        label="Period"
        :options="LLM_WINDOWS"
        :model-value="filters.window"
        data-test="genai-period"
        @update:model-value="emit('change', { window: $event })"
      />
    </template>
  </FilterBar>
</template>
