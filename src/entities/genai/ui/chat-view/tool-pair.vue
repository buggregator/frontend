<script lang="ts" setup>
import { computed, ref } from 'vue'
import { CodeSnippet, IconSvg } from '@/shared/ui'
import { jsonBlock, jsonLine, type ToolState } from '../../lib'
import type { GenAIPart } from '../../types'
import { GenaiLabel } from '../genai-label'

// A tool call with its result, a line each; open: both whole.
type Props = { call: GenAIPart; result: GenAIPart | null; state: ToolState }

const props = defineProps<Props>()

const isOpen = ref(false)
const MISSING: Record<ToolState, string> = {
  done: '',
  waiting: 'no result yet',
  unknown: 'result not loaded yet',
  none: 'no result in this chat'
}
const parts = computed(() => [
  { id: 'arguments', title: 'Arguments', ...jsonBlock(props.call.arguments), cut: props.call.truncated },
  ...(props.result
    ? [{ id: 'result', title: 'Result', ...jsonBlock(props.result.response), cut: props.result.truncated }]
    : [])
])
</script>

<template>
  <div class="tool-pair">
    <button
      type="button"
      class="tool-pair__line"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <IconSvg
        name="chevron-right"
        size="xs"
        class="tool-pair__chevron"
        :class="{ 'tool-pair__chevron--open': isOpen }"
      />
      <span class="tool-pair__name"><span class="sr-only">tool call </span>{{ call.name || 'tool' }}</span>
      <code>{{ jsonLine(call.arguments) }}</code>
      <IconSvg
        name="arrow-right"
        size="xs"
        class="tool-pair__arrow"
      />
      <code
        class="tool-pair__result"
        :class="{ 'tool-pair__result--none': !result }"
      ><span class="sr-only">result: </span>{{ result ? jsonLine(result.response) : MISSING[state] }}</code>
    </button>
    <template v-if="isOpen">
      <section
        v-for="part in parts"
        :key="part.id"
        class="tool-pair__part"
      >
        <h4>
          {{ part.title }}
          <GenaiLabel
            v-if="part.cut"
            tone="warn"
          >
            truncated
          </GenaiLabel>
        </h4>
        <CodeSnippet
          :code="part.code"
          :language="part.language"
          max-height="320px"
          wrap
        />
      </section>
    </template>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.tool-pair {
  min-width: 0;
  border: 1px solid var(--g-line);
  border-radius: 6px;
  overflow: hidden;
}

.tool-pair__line {
  @include g.focus(-2px);

  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  align-items: center;
  gap: 3px 8px;
  width: 100%;
  padding: 7px 10px;
  color: var(--g-text);
  text-align: left;

  &:hover {
    background: var(--g-hover);
  }

  code {
    @include g.mono;
    @include g.ellipsis;
  }

  @media (max-width: 767px) {
    min-height: 44px;
  }
}

.tool-pair__chevron {
  @include g.chevron;
}

.tool-pair__chevron--open {
  transform: rotate(90deg);
}

.tool-pair__name {
  @include g.mono;

  font-weight: 600;
  color: var(--g-strong);
}

.tool-pair__arrow {
  grid-column: 2;
  justify-self: end;
  color: var(--g-muted);
}

.tool-pair__line .tool-pair__result {
  grid-column: 3;
  color: var(--g-muted);
}

.tool-pair__result--none {
  font-style: italic;
}

.tool-pair__part {
  padding: 6px 10px 10px;
  border-top: 1px solid var(--g-line);

  h4 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    font-size: 11px;
    color: var(--g-muted);
  }
}
</style>
