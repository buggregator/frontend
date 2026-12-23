<script lang="ts" setup>
import { computed } from 'vue'
import { countOf, formatClock, formatCost, formatMs, formatTokenSums } from '../../lib'
import type { GenAIChat } from '../../types'
import { ProviderGlyph } from '../provider-glyph'

// A chat in one line, above its text. Default slot: what stands first instead
// of the number of calls when there is no room for their list.
const props = defineProps<{ chat: GenAIChat }>()

const failed = computed(() => (props.chat.errors ? ` · ${props.chat.errors} failed` : ''))
const span = computed(() => {
  const [from, to] = [formatClock(props.chat.started_at), formatClock(props.chat.last_at)]
  return `${from.day} ${from.time}–${to.day === from.day ? '' : `${to.day} `}${to.time}`
})
</script>

<template>
  <div class="chat-summary">
    <slot>
      <span><b>{{ chat.calls.toLocaleString('en-US') }}</b> {{ chat.calls === 1 ? 'call' : 'calls' }}{{ failed }}</span>
    </slot>
    <span
      v-for="model in chat.models"
      :key="`${model.provider} ${model.model}`"
      class="chat-summary__model chat-summary__wide"
      :title="countOf(model.calls, 'call')"
    >
      <ProviderGlyph :provider="model.provider" />{{ model.model }}
    </span>
    <span title="Every call sends the history again, and its tokens count every time">
      <b>{{ formatTokenSums(chat) }}</b> tok
    </span>
    <span title="Estimate from the price list">
      <b>{{ formatCost(chat.cost_usd) }}</b>
      <template v-if="chat.unpriced_calls && chat.cost_usd !== null"> + {{ chat.unpriced_calls }} without price</template>
    </span>
    <span title="From the first call to the end of the last"><b>{{ formatMs(chat.duration_ms) }}</b></span>
    <span class="chat-summary__wide chat-summary__span">{{ span }}</span>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-summary {
  @include g.tokens;

  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  min-height: 45px;
  padding: 8px 20px;
  border-bottom: 1px solid var(--g-line);
  background: var(--g-bg);
  color: var(--g-muted);
  font-size: 12px;

  > span {
    white-space: nowrap;
  }

  b {
    @include g.mono(13px);

    font-weight: 500;
    color: var(--g-strong);
  }

  @media (max-width: 767px) {
    gap: 4px 12px;
    padding: 8px 12px;
  }
}

.chat-summary__model {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--g-strong);
  font-size: 13px;
  font-weight: 500;
}

.chat-summary__span {
  @include g.mono(11px);
}

.chat-summary__wide {
  @media (max-width: 767px) {
    display: none;
  }
}
</style>
