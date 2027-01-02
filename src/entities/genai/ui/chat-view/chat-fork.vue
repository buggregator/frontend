<script lang="ts" setup>
import { computed } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { SegmentedControl, SelectField } from '@/shared/ui'
import { type ChatBranch } from '../../lib'

// Where the app went on from one call several times: which way is shown.
const props = defineProps<{ at: number; branches: ChatBranch[]; open: string }>()
const emit = defineEmits<{ pick: [branch: string] }>()

const times = computed(() => (props.branches.length === 2 ? 'twice' : `${props.branches.length} times`))
const options = computed(() =>
  props.branches.map((b) => ({
    value: b.id,
    label: `Branch ${b.number} · ${countOf(b.calls, 'call')}${b.isLatest ? ' · latest' : ''}`
  }))
)
</script>

<template>
  <div
    class="chat-fork"
    data-test="genai-fork"
  >
    <span>The app went on from #{{ at }} {{ times }}.</span>
    <SelectField
      v-if="branches.length > 4"
      label="Branch"
      hide-label
      :options="options"
      :model-value="open"
      @update:model-value="emit('pick', $event)"
    />
    <SegmentedControl
      v-else
      class="chat-fork__branches"
      label="Branches"
      size="sm"
      :options="options"
      :model-value="open"
      @update:model-value="emit('pick', $event)"
    />
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-fork {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 14px;
  padding: 8px 10px;
  border: 1px dashed var(--g-line-2);
  border-radius: 6px;
  color: var(--g-muted);
  font-size: 12px;
}

.chat-fork__branches {
  max-width: 100%;
  overflow-x: auto;
}
</style>
