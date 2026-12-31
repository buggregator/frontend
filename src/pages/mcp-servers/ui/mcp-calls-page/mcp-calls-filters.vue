<script lang="ts" setup>
import { computed } from 'vue'
import { SearchField, SegmentedControl, SelectField } from '@/shared/ui'
import type { McpFilters } from '../../lib'

// Over the list of calls: the search, which of them, and whose.
const props = defineProps<{ filters: McpFilters; servers: string[]; slowMs: number }>()
const emit = defineEmits<{ change: [patch: Partial<McpFilters>] }>()
const search = defineModel<string>('search', { required: true })

const states = computed(() => [
  { value: '' as const, label: 'All' },
  { value: 'failed' as const, label: 'Errors' },
  { value: 'slow' as const, label: `Slow, ${props.slowMs / 1000} s+` }
])
const servers = computed(() => props.servers.map((value) => ({ value })))
</script>

<template>
  <div
    class="mcp-filters"
    role="search"
    aria-label="Filter MCP calls"
  >
    <SearchField
      v-model="search"
      label="Search MCP calls"
      placeholder="Tool, argument or answer"
      title="Looks at the names and the first 500 characters of the arguments and the answer"
    />
    <div class="mcp-filters__line">
      <SegmentedControl
        :options="states"
        :model-value="filters.state"
        label="Show"
        test-prefix="mcp-state-"
        @update:model-value="emit('change', { state: $event })"
      />
      <SelectField
        v-if="servers.length > 1 || filters.server"
        label="Server"
        hide-label
        any-label="Every server"
        filter
        :options="servers"
        :model-value="filters.server"
        data-test="mcp-server"
        @update:model-value="emit('change', { server: $event })"
      />
    </div>
    <p
      v-if="search.trim()"
      class="mcp-filters__hint"
    >
      Looks at the first 500 characters of an answer.
    </p>
  </div>
</template>

<style lang="scss" scoped>
.mcp-filters {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;

  // In a column its height is its own, not a share of the room.
  > .search-field {
    flex: none;
  }
}

.mcp-filters__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mcp-filters__hint {
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
