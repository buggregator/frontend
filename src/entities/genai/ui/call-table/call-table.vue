<script lang="ts" setup>
import { computed } from 'vue'
import type { GenAICall } from '../../types'
import CallRow from './call-row.vue'
import type { CallTableLayout } from './types'

// Calls to models, newest first. `narrow`: beside the open panel; `phone`:
// one column with the numbers under the prompt.
type Props = {
  calls: GenAICall[]
  layout?: CallTableLayout
  selectedId?: string
  // Arrived while the page is open.
  newIds?: string[]
  // The calls of the run on screen: the others step back.
  runIds?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  layout: 'full',
  selectedId: '',
  newIds: () => [],
  runIds: () => []
})
const emit = defineEmits<{ select: [call: GenAICall] }>()

type Column = { label: string; width?: string; right?: boolean }
const COLUMNS: Record<CallTableLayout, Column[]> = {
  full: [
    { label: 'Time', width: '78px' },
    { label: 'Model', width: '200px' },
    { label: 'Prompt / answer' },
    { label: 'Tokens in / out', width: '128px', right: true },
    { label: 'Cost (est.)', width: '100px' },
    { label: 'Duration', width: '86px', right: true },
    { label: '1st token', width: '86px', right: true },
    { label: 'Result', width: '118px' }
  ],
  narrow: [
    { label: 'Time', width: '78px' },
    { label: 'Model · result', width: '172px' },
    { label: 'Prompt / answer' },
    { label: 'Cost', width: '96px' }
  ],
  phone: [
    { label: 'Time', width: '78px' },
    { label: 'Call' },
    { label: 'Cost', width: '92px' }
  ]
}
const columns = computed(() => COLUMNS[props.layout])
const isDim = (call: GenAICall) => props.runIds.length > 0 && !props.runIds.includes(call.id)
</script>

<template>
  <table
    class="call-table"
    :class="`call-table--${layout}`"
  >
    <caption class="sr-only">
      Calls to language models, newest first
    </caption>
    <colgroup>
      <col
        v-for="column in columns"
        :key="column.label"
        :style="{ width: column.width }"
      >
    </colgroup>
    <thead>
      <tr>
        <th
          v-for="column in columns"
          :key="column.label"
          scope="col"
          :class="{ 'call-table__right': column.right }"
          :title="column.label"
        >
          {{ column.label }}
        </th>
      </tr>
    </thead>
    <tbody>
      <CallRow
        v-for="call in calls"
        :key="call.id"
        :call="call"
        :layout="layout"
        :is-new="newIds.includes(call.id)"
        :is-selected="call.id === selectedId"
        class="call-table__row"
        :class="{
          'call-table__row--on': call.id === selectedId,
          'call-table__row--new': newIds.includes(call.id),
          'call-table__row--dim': isDim(call)
        }"
        @select="emit('select', call)"
      />
    </tbody>
  </table>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.call-table {
  @include g.tokens;
  @include g.table;

  border: 1px solid var(--g-line);
  border-radius: 6px;

  th {
    white-space: normal;
  }
}

.call-table__right {
  text-align: right !important;
}

.call-table--phone {
  border-width: 1px 0;
  border-radius: 0;
}

.call-table__row {
  cursor: pointer;

  &:hover {
    background: var(--g-hover);
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--g-sel-line);
    outline-offset: -2px;
  }
}

.call-table__row--new {
  background: var(--g-new);
}

.call-table__row--on,
.call-table__row--on:hover {
  background: var(--g-sel);
  outline: 1px solid var(--g-sel-line);
  outline-offset: -1px;
}

.call-table__row--dim {
  opacity: 0.5;
}
</style>
