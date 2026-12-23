<script lang="ts" setup>
import { MdText } from '@/shared/ui'
import type { ChatEntry } from '../../lib'
import MessagePart from '../call-conversation/message-part.vue'
import { GenaiLabel } from '../genai-label'
import FoldText from './fold-text.vue'
import ToolPair from './tool-pair.vue'

// One thing in the text of a chat: a message sent, or a part of an answer.
defineProps<{ entry: ChatEntry; time: string }>()
</script>

<template>
  <article
    v-if="entry.kind === 'message'"
    class="chat-entry__message"
  >
    <header>
      <GenaiLabel>{{ entry.role }}</GenaiLabel>
      <span>{{ time }}</span>
    </header>
    <div class="chat-entry__body">
      <MessagePart
        v-for="(part, i) in entry.parts"
        :key="i"
        :part="part"
      />
    </div>
  </article>
  <ToolPair
    v-else-if="entry.kind === 'tool'"
    :call="entry.call"
    :result="entry.result"
    :state="entry.state"
  />
  <MessagePart
    v-else-if="entry.kind === 'result'"
    :part="entry.part"
  />
  <FoldText
    v-else-if="entry.part.type === 'reasoning'"
    label="reasoning"
    :text="entry.part.content ?? ''"
  />
  <div
    v-else-if="entry.part.type === 'text' && entry.part.content"
    class="chat-entry__answer"
  >
    <MdText :text="entry.part.content" />
    <GenaiLabel
      v-if="entry.part.truncated"
      tone="warn"
      title="The rest of this part was not captured"
    >
      truncated
    </GenaiLabel>
  </div>
  <MessagePart
    v-else
    :part="entry.part"
  />
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-entry__message {
  min-width: 0;
  margin-top: 14px;
  padding: 10px 12px;
  border: 1px solid var(--g-line);
  border-radius: 6px;
  background: var(--g-sub);

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;

    > :last-child {
      @include g.mono(11px);

      color: var(--g-muted);
    }
  }
}

.chat-entry__body {
  display: flex;
  flex-direction: column;
  gap: 8px;

  :deep(.message-part__text) {
    font-size: 14px;
    line-height: 1.55;
  }
}

.chat-entry__answer {
  min-width: 0;

  :deep(.md-text) {
    line-height: 1.55;
  }
}
</style>
