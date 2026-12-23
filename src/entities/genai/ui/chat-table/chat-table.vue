<script lang="ts" setup>
import { computed } from 'vue'
import type { GenAIChat } from '../../types'
import ChatRow from './chat-row.vue'
import type { ChatTableLayout } from './types'

// Chats with models, the last active first. `narrow`: a tablet; `phone`: one
// column with the model under the text.
type Props = {
  chats: GenAIChat[]
  layout?: ChatTableLayout
  // By chat id, what the last update brought: «new», «+2 calls».
  marks?: Record<string, string>
}

const props = withDefaults(defineProps<Props>(), { layout: 'full', marks: () => ({}) })
const emit = defineEmits<{ select: [chat: GenAIChat] }>()

type Column = { label: string; width?: string; right?: boolean }
const COLUMNS: Record<ChatTableLayout, Column[]> = {
  full: [
    { label: 'Last call', width: '84px' },
    { label: 'First prompt / last answer' },
    { label: 'Calls', width: '64px', right: true },
    { label: 'Model', width: '196px' },
    { label: 'Tokens in / out', width: '128px', right: true },
    { label: 'Cost (est.)', width: '126px' },
    { label: 'Duration', width: '118px', right: true },
    { label: 'Result', width: '164px' }
  ],
  narrow: [
    { label: 'Last call', width: '84px' },
    { label: 'First prompt / last answer' },
    { label: 'Calls', width: '60px', right: true },
    { label: 'Model', width: '150px' },
    { label: 'Cost (est.)', width: '110px' },
    { label: 'Result', width: '120px' }
  ],
  phone: [
    { label: 'Time', width: '78px' },
    { label: 'Chat' },
    { label: 'Cost', width: '96px' }
  ]
}
const columns = computed(() => COLUMNS[props.layout])
</script>

<template>
  <table
    class="chat-table"
    :class="`chat-table--${layout}`"
  >
    <caption class="sr-only">
      Chats with language models, the last active first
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
          :class="{ 'chat-table__right': column.right }"
          :title="column.label"
        >
          {{ column.label }}
        </th>
      </tr>
    </thead>
    <tbody>
      <ChatRow
        v-for="chat in chats"
        :key="chat.id"
        :chat="chat"
        :layout="layout"
        :mark="marks[chat.id]"
        class="chat-table__row"
        :class="{ 'chat-table__row--new': marks[chat.id] }"
        @select="emit('select', chat)"
      />
    </tbody>
  </table>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-table {
  @include g.tokens;
  @include g.table;

  border: 1px solid var(--g-line);
  border-radius: 6px;

  th {
    white-space: normal;
  }
}

.chat-table__right {
  text-align: right !important;
}

.chat-table--phone {
  border-width: 1px 0;
  border-radius: 0;
}

.chat-table__row--new {
  background: var(--g-new);
}

.chat-table__row {
  cursor: pointer;

  &:hover {
    background: var(--g-hover);
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--g-sel-line);
    outline-offset: -2px;
  }
}
</style>
