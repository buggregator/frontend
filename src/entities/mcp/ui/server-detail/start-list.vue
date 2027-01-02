<script lang="ts" setup>
import { SectionCard } from '@/shared/ui'
import { startedText } from '../../lib/call-words'
import { endText, serverState, startLine } from '../../lib/server-words'
import type { McpStart } from '../../types'

// The runs of a program, the newest first. One picked shows what it wrote.
defineProps<{ starts: McpStart[]; pickedId: string }>()
const emit = defineEmits<{ pick: [id: string] }>()

const isBad = ({ state }: McpStart) => state === 'did_not_start'
</script>

<template>
  <SectionCard
    title="Starts"
    :count="starts.length"
    flush
  >
    <ul class="start-list">
      <li
        v-for="start in starts"
        :key="start.id"
      >
        <button
          type="button"
          class="start-list__row"
          :aria-pressed="start.id === pickedId"
          data-test="mcp-start"
          @click="emit('pick', start.id)"
        >
          <time class="start-list__at">{{ startedText(start.started_at) }}</time>
          <span class="start-list__what">
            <b :class="{ 'start-list__bad': isBad(start) }">{{ endText(start) || serverState(start.state).text }}</b>
            <span class="start-list__line">{{ startLine(start) }}</span>
          </span>
        </button>
      </li>
    </ul>
  </SectionCard>
</template>

<style lang="scss" scoped>
.start-list {
  max-height: 20rem;
  overflow: auto;

  li + li {
    border-top: 1px solid var(--edge);
  }
}

.start-list__row {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 10px;
  width: 100%;
  padding: 8px 14px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &[aria-pressed='true'] {
    background: var(--chosen);

    .start-list__at,
    .start-list__line {
      color: var(--text);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.start-list__at {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
  line-height: 20px;
}

.start-list__what {
  min-width: 0;
  overflow-wrap: anywhere;

  b {
    font-weight: 600;
  }
}

.start-list__bad {
  color: var(--err);
}

.start-list__line {
  display: block;
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
