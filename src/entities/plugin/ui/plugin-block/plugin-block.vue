<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet, EventNote, EventTag, KeyValues, SectionCard } from '@/shared/ui'
import { isKnownBlock, labelTone } from '../../lib'
import type { PluginBlock, UnknownBlock } from '../../types'

// One block of a plugin's card. All of it is a sender's text: drawn as text only.
type Props = {
  block: PluginBlock | UnknownBlock
}

const props = defineProps<Props>()

const known = computed(() => (isKnownBlock(props.block) ? props.block : null))
// A value that is empty keeps its row: the plugin named it.
const rows = computed(() =>
  known.value?.type === 'keyvalue'
    ? known.value.items.map(({ key, value }) => ({ label: key, value: value === '' ? '—' : value }))
    : []
)
const isFlush = computed(
  () => !known.value || ['keyvalue', 'table', 'code'].includes(known.value.type)
)
</script>

<template>
  <SectionCard
    :title="block.title"
    :count="known?.type === 'table' ? known.rows.length : null"
    :flush="isFlush"
    :data-block="block.type"
  >
    <template v-if="!known">
      <EventNote tone="warn">
        This version does not know the block «{{ block.type }}». It is shown as sent.
      </EventNote>
      <CodeSnippet
        :code="JSON.stringify(block, null, 2)"
        language="json"
        max-height="60vh"
      />
    </template>

    <p
      v-else-if="known.type === 'text'"
      class="plugin-block__text"
    >
      {{ known.text }}
    </p>

    <template v-else-if="known.type === 'labels'">
      <div
        v-if="known.labels.length"
        class="plugin-block__labels"
      >
        <EventTag
          v-for="(label, i) in known.labels"
          :key="i"
          :tone="labelTone(label)"
          wrap
        >
          {{ label.text }}
        </EventTag>
      </div>
      <p
        v-else
        class="plugin-block__empty"
      >
        No labels.
      </p>
    </template>

    <KeyValues
      v-else-if="known.type === 'keyvalue' && rows.length"
      :rows="rows"
    />

    <!-- A wide table scrolls by itself, with the arrow keys too. -->
    <div
      v-else-if="known.type === 'table' && known.rows.length"
      class="plugin-block__scroll"
      role="region"
      :aria-label="block.title || 'Table'"
      tabindex="0"
    >
      <table class="plugin-block__table">
        <thead>
          <tr>
            <th
              v-for="(column, i) in known.columns"
              :key="i"
              scope="col"
            >
              {{ column }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in known.rows"
            :key="i"
          >
            <td
              v-for="(cell, j) in row"
              :key="j"
            >
              {{ cell }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Of no language it is mostly words, the message of a failed test: read, not scrolled. -->
    <CodeSnippet
      v-else-if="known.type === 'code'"
      :code="known.code"
      :language="known.language || 'plaintext'"
      :wrap="!known.language"
      max-height="60vh"
    />

    <p
      v-else
      class="plugin-block__empty plugin-block__empty--flush"
    >
      {{ known.type === 'table' ? 'No rows.' : 'No values.' }}
    </p>
  </SectionCard>
</template>

<style lang="scss" scoped>
.plugin-block__text {
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.plugin-block__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.plugin-block__empty {
  color: var(--text-2);
  font-size: 12.5px;
}

.plugin-block__empty--flush {
  padding: 10px 14px;
}

.plugin-block__scroll {
  overflow-x: auto;

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.plugin-block__table {
  width: 100%;
  font-size: 12px;

  th {
    height: 32px;
    padding: 0 14px;
    color: var(--text-3);
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }

  td {
    @apply font-mono;

    // `break-word`, not `anywhere`: a long value takes its width before it breaks.
    min-width: 6rem;
    max-width: 28rem;
    padding: 5px 14px;
    color: var(--text-2);
    vertical-align: top;
    overflow-wrap: break-word;
  }

  tbody tr {
    border-top: 1px solid var(--edge);

    &:hover {
      background: var(--field);
    }
  }
}
</style>
