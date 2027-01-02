<script lang="ts" setup>
import { computed } from 'vue'
import { browserDateTime } from '@/shared/lib/formats/browser-time'
import { countOf } from '@/shared/lib/formats/count-text'
import {
  callOutcome,
  formatClock,
  formatMs,
  formatTokens,
  formatTokenSums,
  isUsualFinish,
  modelName
} from '../../lib'
import type { GenAIChat } from '../../types'
import { GenaiCost } from '../genai-cost'
import { GenaiLabel } from '../genai-label'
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
  const { source, stream } = last.value
  const others = models.slice(1).map((m) => m.model)
  return [
    !isOne.value && others.length ? `+ ${others.join(', ')}` : model.value.provider,
    isOne.value && source === 'span' && 'span',
    isOne.value && stream && 'stream'
  ]
    .filter(Boolean)
    .join(', ')
})
// Apart from the names: they are cut when the column is narrow, the count is not.
const tools = computed(() => {
  const { tool_calls: count } = props.chat
  return count ? countOf(count, 'tool call') : ''
})
const phoneCounts = computed(() =>
  [!isOne.value && countOf(props.chat.calls, 'call'), tools.value].filter(Boolean).join(', ')
)
const modelTitle = computed(() => {
  if (!isOne.value) {
    return props.chat.models
      .map((m) => `${m.model} (${m.provider}): ${countOf(m.calls, 'call')}`)
      .join('\n')
  }
  const { model: answered, request_model: asked } = last.value
  return answered === model.value.name ? answered : `${answered} (asked for ${asked})`
})

const outcome = computed(() => callOutcome(last.value))
// An unusual end of the only call: «length» is an answer cut short.
const oddFinish = computed(() => {
  const { failed, text } = outcome.value
  return isOne.value && !failed && !isUsualFinish(text) ? text : ''
})
// What went wrong, beside the number of calls; nothing when nothing did.
const labels = computed(() => {
  const { errors } = props.chat
  const { failed, text } = outcome.value
  // Next to the last one's error only when there are others.
  return [
    { text: failed ? text : '', tone: 'error' as const },
    { text: errors > (failed ? 1 : 0) ? `${errors} failed` : '', tone: 'error' as const },
    { text: oddFinish.value, tone: 'warn' as const }
  ].filter((label) => label.text)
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
      :title="browserDateTime(chat.last_at)"
    >
      {{ clock.time }}
      <span
        v-if="clock.day"
        class="chat-row__sub"
      >{{ clock.day }}</span>
      <GenaiLabel
        v-if="mark"
        tone="new"
        class="chat-row__mark"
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
          <span class="chat-row__name">{{ model.name }}</span>
        </button>
        <span
          v-if="phoneCounts"
          class="chat-row__count"
        >{{ phoneCounts }}</span>
      </div>
      <span
        v-if="layout === 'phone' && labels.length"
        class="chat-row__labels"
      >
        <GenaiLabel
          v-for="label in labels"
          :key="label.text"
          :tone="label.tone"
        >{{ label.text }}</GenaiLabel>
      </span>
    </td>

    <template v-if="layout !== 'phone'">
      <td
        class="chat-row__number"
        :class="isOne ? 'chat-row__number--one' : 'chat-row__number--many'"
      >
        <span class="chat-row__calls">
          <GenaiLabel
            v-for="label in labels"
            :key="label.text"
            :tone="label.tone"
          >{{ label.text }}</GenaiLabel>
          {{ chat.calls.toLocaleString('en-US') }}
        </span>
      </td>
      <td>
        <button
          type="button"
          class="chat-row__model"
          :title="modelTitle"
          :aria-label="name"
          @click.stop="emit('select')"
        >
          <span class="chat-row__name">{{ model.name }}</span>
        </button>
        <span
          class="chat-row__under-model"
          :title="[underModel, tools].filter(Boolean).join(', ')"
        >
          <span class="chat-row__sub">{{ underModel }}</span>
          <span
            v-if="tools"
            class="chat-row__tools"
          >, {{ tools }}</span>
        </span>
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

    <td class="chat-row__cost">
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

// On a line of its own; a long count takes two lines, never a cut number.
.chat-row__mark {
  display: flex;
  width: fit-content;
  max-width: 100%;
  height: auto;
  min-height: 18px;
  margin-top: 2px;
  white-space: normal;
}

.chat-row__under-model {
  display: flex;
  font-size: 11px;
  color: var(--g-muted);
}

.chat-row__tools {
  flex: none;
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
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
  margin-top: 2px;
  font-size: 12px;
}

.chat-row__count {
  @include g.mono(11px);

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

.chat-row__cost {
  text-align: right;
}

.chat-row__calls {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  justify-content: flex-end;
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
