<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue'
import { plainCountOf, wordOf } from '@/shared/lib/formats/count-text'
import { conversationOf, toolNamesOf } from '../../lib'
import type { GenAICallDetail } from '../../types'
import { GenaiLabel } from '../genai-label'
import MessageBlock from './message-block.vue'
import NotRecorded from './not-recorded.vue'

// What was sent to the model and what came back. The history every call
// repeats is behind a button; what the server did not keep is a dashed line.
const props = defineProps<{ call: GenAICallDetail }>()

const view = computed(() => conversationOf(props.call))
const toolNames = computed(() => toolNamesOf(props.call))

const isAll = ref(false)
const sent = computed(() =>
  isAll.value ? [...view.value.earlier, ...view.value.recent] : view.value.recent
)
const sentCount = computed(() => props.call.messages.length + props.call.omitted_messages)

const list = ref<HTMLElement | null>(null)
const showEarlier = async () => {
  isAll.value = true
  await nextTick()
  // The button is gone: the focus goes to what it opened.
  list.value?.focus()
}
</script>

<template>
  <NotRecorded
    v-if="!view.recorded && !call.error"
    :service="call.service"
  />
  <div
    v-else
    class="call-conversation"
  >
    <h3 class="call-conversation__title">
      Sent
      <span>{{ plainCountOf(sentCount, 'message') }}</span>
    </h3>
    <MessageBlock
      v-for="(message, i) in view.system"
      :key="`system-${i}`"
      :message="message"
      :tool-names="toolNames"
      clip
    />
    <p
      v-if="call.omitted_messages"
      class="call-conversation__omitted"
    >
      {{ call.omitted_messages }} earlier
      {{ wordOf(call.omitted_messages, 'message') }} not stored
    </p>
    <button
      v-if="view.earlier.length && !isAll"
      type="button"
      class="call-conversation__more"
      data-test="genai-earlier"
      @click="showEarlier"
    >
      Show {{ view.earlier.length }} earlier messages
    </button>
    <div
      ref="list"
      class="call-conversation__list"
      tabindex="-1"
    >
      <MessageBlock
        v-for="(message, i) in sent"
        :key="i"
        :message="message"
        :tool-names="toolNames"
      />
    </div>

    <h3 class="call-conversation__title">
      Answer
      <GenaiLabel v-if="call.finish_reason">
        {{ call.finish_reason }}
      </GenaiLabel>
    </h3>
    <div
      v-if="call.error"
      class="call-conversation__error"
    >
      <GenaiLabel tone="error">
        {{ call.status_code ? `HTTP ${call.status_code}` : 'no answer' }}
      </GenaiLabel>
      <p>{{ call.error }}</p>
    </div>
    <MessageBlock
      v-for="(message, i) in call.output"
      :key="`output-${i}`"
      :message="message"
      :tool-names="toolNames"
      is-answer
    />
    <p
      v-if="call.truncated"
      class="call-conversation__note"
    >
      <GenaiLabel tone="warn">
        truncated
      </GenaiLabel>
      The exchange was larger than what Buggregator keeps: parts marked «truncated» end early.
    </p>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.call-conversation {
  @include g.tokens;

  display: flex;
  flex-direction: column;
  gap: 8px;
}

.call-conversation__title {
  @include g.caps;

  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;

  &::after {
    content: '';
    flex: 1;
    border-top: 1px solid var(--g-line);
  }

  span {
    font-weight: 400;
    text-transform: none;
  }
}

.call-conversation__list {
  display: flex;
  flex-direction: column;
  gap: 8px;

  &:focus {
    outline: none;
  }
}

.call-conversation__omitted {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--g-muted);
  font-size: 12px;

  &::before,
  &::after {
    content: '';
    flex: 1;
    border-top: 1px dashed var(--g-line-2);
  }
}

.call-conversation__more {
  @include g.focus;

  padding: 4px;
  color: var(--g-accent);
  font-size: 12px;
}

.call-conversation__error {
  padding: 8px 10px;
  border: 1px solid var(--g-err-line);
  border-radius: 6px;
  background: var(--g-err-bg);

  p {
    @include g.mono;

    margin-top: 6px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
}

.call-conversation__note {
  color: var(--g-muted);
  font-size: 12px;
}
</style>
