<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent } from 'vue'
import { SetupHelpButton } from '@/widgets/ui'
import type { GenAIStats } from '@/entities/genai'
import { useConnectionStore } from '@/shared/stores/connections'
import { RouteName } from '@/shared/types'
import { AppHeader, IconSvg, SearchBar, SegmentedControl } from '@/shared/ui'
import {
  chipsOf,
  facetsOf,
  LLM_FIELDS,
  LLM_WINDOWS,
  patchOf,
  withoutChip,
  type LlmFilters
} from '../../lib'

// The page's header: where it is, Clear and setup help; the period, the
// filters and the search under them.
type Props = {
  filters: LlmFilters
  // The values «Add filter» offers come from the totals.
  totals: GenAIStats | null
  withHelp: boolean
  withSearch: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ change: [patch: Partial<LlmFilters>]; clear: [] }>()
const search = defineModel<string>('search', { required: true })

const FeedFilterBar = defineAsyncComponent(() =>
  import('@/widgets/ui/feed-filter-bar').then((m) => m.FeedFilterBar)
)

const { isConnectedWS } = storeToRefs(useConnectionStore())

const period = computed({
  get: () => props.filters.window,
  set: (value: string) => emit('change', { window: value })
})
const chips = computed(() => chipsOf(props.filters))
const ownFields = {
  fields: LLM_FIELDS,
  load: async () => (props.totals ? facetsOf(props.totals) : {})
}
</script>

<template>
  <AppHeader keep-title>
    <RouterLink
      :to="{ name: RouteName.Home }"
      class="llm-header__crumb"
    >
      Home
    </RouterLink>
    <span
      class="llm-header__crumb llm-header__sep"
      aria-hidden="true"
    >/</span>
    <span class="llm-header__current">LLM calls</span>
    <template #controls>
      <span
        class="llm-header__live"
        :class="{ 'llm-header__live--off': !isConnectedWS }"
      >{{ isConnectedWS ? 'Live' : 'Offline' }}</span>
      <button
        type="button"
        class="action-btn action-btn--danger"
        title="Delete all LLM calls"
        aria-label="Delete all LLM calls"
        data-test="genai-clear"
        @click="emit('clear')"
      >
        <IconSvg
          name="trash-bin"
          class="action-btn__icon"
        />
        <span class="action-btn__text">Clear</span>
      </button>
      <SetupHelpButton
        v-if="withHelp"
        section-id="llm-calls"
        section-title="LLM calls"
      />
    </template>
    <template #toolbar>
      <SegmentedControl
        v-model="period"
        :options="LLM_WINDOWS"
        label="Period"
        size="sm"
        test-prefix="genai-period-"
      />
      <FeedFilterBar
        class="llm-header__filters"
        :facets="false"
        :extra="chips"
        :own="ownFields"
        @add-extra="emit('change', patchOf($event))"
        @remove-extra="emit('change', withoutChip($event))"
      />
      <SearchBar
        v-if="withSearch"
        v-model="search"
        class="llm-header__search"
        placeholder="Search prompts, answers, errors"
        label="Search LLM calls"
      />
    </template>
  </AppHeader>
</template>

<style lang="scss" scoped>
.llm-header__crumb {
  @apply text-gray-500 dark:text-gray-400;
}

.llm-header__sep {
  @apply mx-1.5;
}

.llm-header__current {
  @apply font-semibold text-gray-900 dark:text-gray-100;
}

.llm-header__live {
  @apply inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300;

  &::before {
    content: '';
    @apply w-2 h-2 rounded-full bg-green-500;
  }
}

.llm-header__live--off::before {
  @apply bg-transparent border border-gray-500;
}

.llm-header__filters {
  flex: 1;
}

.llm-header__search {
  flex: 0 1 280px;
}
</style>
