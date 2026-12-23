<script lang="ts" setup>
import { computed } from 'vue'
import {
  callOutcome,
  countOf,
  formatClock,
  formatMs,
  formatTokens,
  formatTokenSums,
  modelName
} from '../../lib'
import type { GenAIChat } from '../../types'
import { GenaiCost } from '../genai-cost'
import { GenaiLabel } from '../genai-label'
import { ProviderGlyph } from '../provider-glyph'
import type { ChatTableLayout } from './types'

// One chat. A chat of one call reads as that call: no sums to explain.
type Props = { chat: GenAIChat; layout: ChatTableLayout; mark?: string }

const props = withDefaults(defineProps<Props>(), { mark: '' })
const emit = defineEmits<{ select: [] }>()

const last = computed(() => props.chat.last_call)
const isOne = computed(() => props.chat.calls === 1)
const clock = computed(() => formatClock(props.chat.last_at))

const model = computed(() =>
  isOne.value
    ? { provider: last.value.provider, name: modelName(last.value) }
    : { provider: props.chat.models[0].provider, name: props.chat.models[0].model }
)
const underModel = computed(() => {
  const { models } = props.chat
  if (!isOne.value && models.length > 1) return `+ ${models.slice(1).map((m) => m.model).join(', ')}`
  const { source, stream } = last.value
  return [model.value.provider, isOne.value && source === 'span' && 'span', isOne.value && stream && 'stream']
    .filter(Boolean).join(' · ')
})
const modelTitle = computed(() => {
  if (!isOne.value) return props.chat.models.map((m) => `${m.model}: ${countOf(m.calls, 'call')}`).join('\n')
  const { model: answered, request_model: asked } = last.value
  return answered === model.value.name ? answered : `${answered} (asked for ${asked})`
})

const outcome = computed(() => callOutcome(last.value))
type Label = { tone: 'plain' | 'error' | 'tool'; text: string; hint?: string }
const labels = computed(() => {
  const { errors, tool_calls: tools } = props.chat
  const { failed, text } = outcome.value
  const all: Label[] = []
  if (failed) all.push({ tone: 'error', text })
  else if (isOne.value && text && props.layout !== 'phone') all.push({ tone: 'plain', text })
  // Next to the last one's error only when there are others.
  if (errors > (failed ? 1 : 0)) all.push({ tone: 'error', text: `${errors} failed` })
  if (tools) all.push({ tone: 'tool', text: String(tools), hint: 'Tool calls' })
  return all
})

const name = computed(
  () => `Open the chat: ${props.chat.prompt || 'prompt not recorded'}, ${countOf(props.chat.calls, 'call')}`
)
</script>

<template>
  <tr
    class="chat-row"
    :data-chat-id="chat.id"
    @click="emit('select')"
  >
    <td
      class="chat-row__time"
      :title="new Date(chat.last_at).toLocaleString()"
    >
      {{ clock.time }}
      <span
        v-if="clock.day"
        class="chat-row__sub"
      >{{ clock.day }}</span>
      <GenaiLabel
        v-if="mark"
        tone="new"
      >
        {{ mark }}
      </GenaiLabel>
    </td>

    <td class="chat-row__text">
      <p
        class="chat-row__line"
        :class="chat.prompt ? 'chat-row__prompt' : 'chat-row__none'"
      >
        {{ chat.prompt || 'prompt not recorded' }}
      </p>
      <p
        class="chat-row__line chat-row__answer"
        :class="{ 'chat-row__error': chat.last_error }"
      >
        {{ chat.last_error || chat.answer }}
      </p>
      <!-- The model and the result have no columns on a phone. -->
      <div
        v-if="layout === 'phone'"
        class="chat-row__under"
      >
        <button
          type="button"
          class="chat-row__model"
          :aria-label="name"
          @click.stop="emit('select')"
        >
          <ProviderGlyph :provider="model.provider" />
          <span class="chat-row__name">{{ model.name }}</span>
        </button>
        <span
          v-if="!isOne"
          class="chat-row__count"
        >· {{ countOf(chat.calls, 'call') }}</span>
      </div>
      <span
        v-if="layout === 'phone' && labels.length"
        class="chat-row__labels"
      >
        <GenaiLabel
          v-for="label in labels"
          :key="label.text"
          :tone="label.tone"
          :title="label.hint"
        ><span
          v-if="label.hint"
          class="sr-only"
        >{{ label.hint }}:</span>{{ label.text }}</GenaiLabel>
      </span>
    </td>

    <template v-if="layout !== 'phone'">
      <td
        class="chat-row__number"
        :class="isOne ? 'chat-row__number--one' : 'chat-row__number--many'"
      >
        {{ chat.calls.toLocaleString('en-US') }}
      </td>
      <td>
        <button
          type="button"
          class="chat-row__model"
          :title="modelTitle"
          :aria-label="name"
          @click.stop="emit('select')"
        >
          <ProviderGlyph :provider="model.provider" />
          <span class="chat-row__name">{{ model.name }}</span>
        </button>
        <span class="chat-row__sub">{{ underModel }}</span>
      </td>
    </template>

    <td
      v-if="layout === 'full'"
      class="chat-row__number"
      :title="chat.untokened_calls === chat.calls ? 'Tokens not reported' : undefined"
    >
      {{ formatTokenSums(chat) }}
      <span
        v-if="chat.cached_tokens"
        class="chat-row__sub"
      >{{ formatTokens(chat.cached_tokens) }} cached</span>
    </td>

    <td>
      <GenaiCost :call="isOne ? last : { ...last, cost_usd: chat.cost_usd }" />
      <span
        v-if="chat.unpriced_calls && chat.cost_usd !== null"
        class="chat-row__sub"
        :title="`${countOf(chat.unpriced_calls, 'call')} without a price: not in the sum`"
      >+ {{ chat.unpriced_calls }} no price</span>
    </td>

    <td
      v-if="layout === 'full'"
      class="chat-row__number"
    >
      {{ formatMs(chat.duration_ms) }}
    </td>
    <td v-if="layout !== 'phone'">
      <span class="chat-row__labels">
        <GenaiLabel
          v-for="label in labels"
          :key="label.text"
          :tone="label.tone"
          :title="label.hint"
        ><span
          v-if="label.hint"
          class="sr-only"
        >{{ label.hint }}:</span>{{ label.text }}</GenaiLabel>
      </span>
    </td>
  </tr>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-row {
  @include g.cells;
}

.chat-row__time {
  @include g.mono;

  color: var(--g-muted);
  white-space: nowrap;
}

.chat-row__model {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  color: var(--g-strong);

  // The ring is the row's.
  &:focus-visible {
    outline: none;
  }
}

.chat-row__name {
  @include g.ellipsis;

  font-weight: 600;
}

.chat-row__sub {
  @include g.ellipsis;

  display: block;
  font-size: 11px;
  color: var(--g-muted);
}

.chat-row__line {
  @include g.ellipsis;
}

.chat-row__prompt {
  color: var(--g-strong);
}

.chat-row__none {
  font-style: italic;
  color: var(--g-faint);
}

.chat-row__answer {
  min-height: 18px;
  font-size: 12px;
  color: var(--g-muted);
}

.chat-row__error {
  color: var(--g-err);
}

.chat-row__under {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: 12px;
}

.chat-row__count {
  @include g.mono(11px);

  flex: none;
  color: var(--g-muted);
}

.chat-row__number {
  @include g.mono;

  text-align: right;
  white-space: nowrap;
}

.chat-row__number--one {
  color: var(--g-muted);
}

.chat-row__number--many {
  font-weight: 600;
  color: var(--g-strong);
}

.chat-row__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;

  .chat-row__text > & {
    margin-top: 3px;
  }
}
</style>
