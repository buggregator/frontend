<script lang="ts" setup>
import { computed } from 'vue'
import { callOutcome, formatClock, formatMs, formatTokens, modelName } from '../../lib'
import type { GenAICall } from '../../types'
import { GenaiCost } from '../genai-cost'
import { GenaiLabel } from '../genai-label'
import { ProviderGlyph } from '../provider-glyph'
import type { CallTableLayout } from './types'

type Props = { call: GenAICall; layout: CallTableLayout; isNew: boolean; isSelected: boolean }

const props = defineProps<Props>()
const emit = defineEmits<{ select: [] }>()

const clock = computed(() => formatClock(props.call.started_at))
const outcome = computed(() => callOutcome(props.call))
const tokens = computed(
  () => `${formatTokens(props.call.input_tokens)} / ${formatTokens(props.call.output_tokens)}`
)
const hasTokens = computed(
  () => props.call.input_tokens !== null || props.call.output_tokens !== null
)
const origin = computed(() =>
  [
    props.call.provider,
    props.call.source === 'span' && 'span',
    props.call.stream && 'stream'
  ].filter(Boolean).join(' · ')
)
const modelTitle = computed(() =>
  props.call.model === modelName(props.call)
    ? props.call.model
    : `${props.call.model} (asked for ${props.call.request_model})`
)
const numbers = computed(() =>
  [
    `${tokens.value} tok`,
    formatMs(props.call.duration_ms),
    props.call.stream && `1st ${formatMs(props.call.ttft_ms)}`
  ].filter(Boolean).join(' · ')
)
</script>

<template>
  <tr
    class="call-row"
    :data-call-id="call.id"
    :aria-current="isSelected ? 'true' : undefined"
    @click="emit('select')"
  >
    <td
      class="call-row__time"
      :title="new Date(call.started_at).toLocaleString()"
    >
      <GenaiLabel
        v-if="isNew"
        tone="new"
      >
        new
      </GenaiLabel>
      {{ clock.time }}
      <span
        v-if="clock.day"
        class="call-row__sub"
      >{{ clock.day }}</span>
    </td>

    <td>
      <button
        type="button"
        class="call-row__model"
        :title="modelTitle"
        :aria-label="`Open the call to ${modelName(call)} at ${clock.time}`"
        @click.stop="emit('select')"
      >
        <ProviderGlyph :provider="call.provider" />
        <span class="call-row__name">{{ modelName(call) }}</span>
      </button>
      <span
        v-if="layout !== 'narrow'"
        class="call-row__sub"
      >{{ origin }}</span>
      <div
        v-if="layout === 'phone'"
        class="call-row__text"
      >
        <p
          v-if="call.prompt"
          class="call-row__prompt"
        >
          {{ call.prompt }}
        </p>
        <p
          v-else
          class="call-row__none"
        >
          prompt not recorded
        </p>
        <p :class="call.error ? 'call-row__error' : 'call-row__answer'">
          {{ call.error || call.answer }}
        </p>
        <p class="call-row__sub">
          {{ numbers }}
        </p>
      </div>
      <span
        v-if="layout !== 'full'"
        class="call-row__labels"
      >
        <GenaiLabel
          v-if="outcome.text"
          :tone="outcome.failed ? 'error' : 'plain'"
        >{{ outcome.text }}</GenaiLabel>
        <GenaiLabel
          v-if="call.tool_calls"
          tone="tool"
          title="Tool calls in the answer"
        ><span class="sr-only">tool calls:</span>{{ call.tool_calls }}</GenaiLabel>
      </span>
    </td>

    <td
      v-if="layout !== 'phone'"
      class="call-row__text"
    >
      <p
        v-if="call.prompt"
        class="call-row__prompt"
      >
        {{ call.prompt }}
      </p>
      <p
        v-else
        class="call-row__none"
      >
        prompt not recorded
      </p>
      <p :class="call.error ? 'call-row__error' : 'call-row__answer'">
        {{ call.error || call.answer }}
      </p>
    </td>

    <td
      v-if="layout === 'full'"
      class="call-row__number"
      :title="hasTokens ? undefined : 'Tokens not reported'"
    >
      {{ tokens }}
      <span
        v-if="call.cached_tokens"
        class="call-row__sub"
      >{{ formatTokens(call.cached_tokens) }} cached</span>
    </td>

    <td>
      <GenaiCost :call="call" />
    </td>

    <template v-if="layout === 'full'">
      <td class="call-row__number">
        {{ formatMs(call.duration_ms) }}
      </td>
      <td class="call-row__number">
        <template v-if="call.stream">
          {{ formatMs(call.ttft_ms) }}
        </template>
        <span
          v-else
          class="sr-only"
        >not streamed</span>
      </td>
      <td>
        <span class="call-row__labels">
          <GenaiLabel
            v-if="outcome.text"
            :tone="outcome.failed ? 'error' : 'plain'"
          >{{ outcome.text }}</GenaiLabel>
          <GenaiLabel
            v-if="call.tool_calls"
            tone="tool"
            title="Tool calls in the answer"
          ><span class="sr-only">tool calls:</span>{{ call.tool_calls }}</GenaiLabel>
        </span>
      </td>
    </template>
  </tr>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.call-row {
  @include g.cells;
}

.call-row__time {
  @include g.mono;

  color: var(--g-muted);
  white-space: nowrap;
}

.call-row__model {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  color: var(--g-strong);

  // The ring is the row's.
  &:focus-visible {
    outline: none;
  }
}

.call-row__name {
  @include g.ellipsis;

  font-weight: 600;
}

.call-row__sub {
  @include g.ellipsis;

  display: block;
  font-size: 11px;
  color: var(--g-muted);
}

.call-row__text {
  min-width: 0;
}

.call-row__prompt,
.call-row__answer,
.call-row__error,
.call-row__none {
  @include g.ellipsis;
}

.call-row__prompt {
  color: var(--g-strong);
}

.call-row__answer,
.call-row__error {
  min-height: 18px;
  font-size: 12px;
  color: var(--g-muted);
}

.call-row__error {
  color: var(--g-err);
}

.call-row__none {
  font-style: italic;
  color: var(--g-faint);
}

.call-row__number {
  @include g.mono;

  text-align: right;
  white-space: nowrap;
}

.call-row__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 2px;
}
</style>
