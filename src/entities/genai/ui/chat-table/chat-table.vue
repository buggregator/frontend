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
  // The chat shown beside the table.
  openId?: string
}

const props = withDefaults(defineProps<Props>(), { layout: 'full', marks: () => ({}), openId: undefined })
const emit = defineEmits<{ select: [chat: GenAIChat] }>()

type Column = { label: string; width?: string; right?: boolean }
const COLUMNS: Record<ChatTableLayout, Column[]> = {
  full: [
    { label: 'Last call', width: '100px' },
    { label: 'First prompt' },
    { label: 'Calls', width: '132px', right: true },
    { label: 'Model', width: '196px' },
    { label: 'Tokens in / out', width: '128px', right: true },
    { label: 'Cost', width: '112px', right: true },
    { label: 'Time', width: '92px', right: true }
  ],
  narrow: [
    { label: 'Last call', width: '84px' },
    { label: 'First prompt' },
    { label: 'Calls', width: '120px', right: true },
    { label: 'Model', width: '150px' },
    { label: 'Cost', width: '100px', right: true }
  ],
  phone: [
    { label: 'Time', width: '78px' },
    { label: 'Chat' },
    { label: 'Cost', width: '96px', right: true }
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
        :class="{
          'chat-table__row--new': marks[chat.id],
          'chat-table__row--open': chat.id === openId
        }"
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
  border-radius: var(--card-r);
  background: var(--g-bg);

  th {
    white-space: normal;
  }
}

.chat-table__row--open {
  background: var(--g-hover);
  box-shadow: inset 2px 0 0 var(--g-accent);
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
