<script lang="ts" setup>
import { computed } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { formatClock, isCutOff, textOf, type TurnText } from '../../lib'
import type { GenAITurn } from '../../types'
import CallLine from './call-line.vue'
import ChatEntry from './chat-entry.vue'
import FoldText from './fold-text.vue'

// What one call adds to the chat: what was sent, the call, its answer.
type Props = {
  turn: GenAITurn
  number: number
  // null: not loaded yet.
  text: TurnText | null
  isOpen: boolean
  isNew: boolean
  retryOf?: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ open: [] }>()

const time = computed(() => formatClock(props.turn.started_at).time)

// Near the height it will have, so that the page does not jump.
const height = computed(() => {
  const { answer, tool_calls: tools, link } = props.turn
  const lines = Math.ceil(answer.length / 100)
  return 16 + lines * 22 + tools * 66 + (link === 'first' ? 110 : 0)
})
</script>

<template>
  <div class="chat-turn">
    <template v-if="text">
      <FoldText
        v-for="(message, i) in text.system"
        :key="`system-${i}`"
        :label="number > 1 && turn.link !== 'first' ? 'system changed' : 'system'"
        :text="textOf(message)"
      />
      <p
        v-if="text.omitted"
        class="chat-turn__gap"
      >
        {{ countOf(text.omitted, 'earlier message') }} not stored
      </p>
      <ChatEntry
        v-for="(entry, i) in text.asked"
        :key="`asked-${i}`"
        :entry="entry"
        :time="time"
      />
    </template>
    <section
      class="chat-turn__call"
      :class="{ 'chat-turn__call--open': isOpen }"
      :aria-label="`Call ${number}`"
      :aria-current="isOpen ? 'true' : undefined"
    >
      <CallLine
        :call="turn"
        :number="number"
        :is-open="isOpen"
        :is-new="isNew"
        :retry-of="retryOf"
        @open="emit('open')"
      />
      <div
        v-if="!text"
        class="chat-turn__skeleton"
        :style="{ height: `${height}px` }"
        data-test="genai-turn-skeleton"
      >
        <span class="sr-only">Loading</span>
      </div>
      <div
        v-else-if="text.answer.length || turn.error"
        class="chat-turn__answer"
      >
        <!-- An answer cut off comes first, then what cut it. -->
        <p
          v-if="turn.error && !isCutOff(turn)"
          class="chat-turn__error"
        >
          {{ turn.error }}
        </p>
        <ChatEntry
          v-for="(entry, i) in text.answer"
          :key="i"
          :entry="entry"
          :time="time"
        />
        <p
          v-if="turn.error && isCutOff(turn)"
          class="chat-turn__error"
        >
          {{ turn.error }}
        </p>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-turn {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.chat-turn__gap {
  @include g.gap;
}

.chat-turn__call {
  min-width: 0;
  margin-inline: -9px;
  padding: 0 8px 8px;
  border: 1px solid transparent;
  border-radius: 6px;
}

.chat-turn__call--open {
  border-color: var(--g-sel-line);
}

.chat-turn__answer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 6px;
}

.chat-turn__error {
  @include g.error-box;
}

.chat-turn__skeleton {
  margin-top: 6px;
  border-radius: 6px;
  background: repeating-linear-gradient(var(--g-line) 0 12px, transparent 12px 22px);
  opacity: 0.5;
}
</style>
