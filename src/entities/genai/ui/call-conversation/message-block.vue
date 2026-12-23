<script lang="ts" setup>
import { computed, ref } from 'vue'
import { textLength } from '../../lib'
import type { GenAIMessage } from '../../types'
import { GenaiLabel } from '../genai-label'
import MessagePart from './message-part.vue'

type Props = {
  message: GenAIMessage
  toolNames: Record<string, string>
  // The answer of the call on screen, outlined.
  isAnswer?: boolean
  // A long text starts folded.
  clip?: boolean
}

const props = defineProps<Props>()

const chars = computed(() => textLength(props.message))
const isOpen = ref(false)
const canClip = computed(() => !!props.clip && chars.value > 180)
</script>

<template>
  <article
    class="message-block"
    :class="{ 'message-block--answer': isAnswer }"
  >
    <header class="message-block__head">
      <GenaiLabel>{{ message.role }}</GenaiLabel>
      <b v-if="isAnswer">answer of this call</b>
      <span
        v-if="chars"
        class="message-block__chars"
      >{{ chars.toLocaleString('en-US') }} chars</span>
    </header>
    <div
      class="message-block__body"
      :class="{ 'message-block__body--clip': canClip && !isOpen }"
    >
      <MessagePart
        v-for="(part, i) in message.parts"
        :key="i"
        :part="part"
        :tool-name="toolNames[part.id ?? '']"
      />
    </div>
    <button
      v-if="canClip"
      type="button"
      class="message-block__more"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      {{ isOpen ? 'Show less' : 'Show all' }}
    </button>
  </article>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.message-block {
  min-width: 0;
  border: 1px solid var(--g-line);
  border-radius: 6px;
}

.message-block__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--g-line);
  font-size: 12px;
}

.message-block--answer {
  border-color: var(--g-sel-line);

  .message-block__head {
    border-radius: 6px 6px 0 0;
    background: var(--g-sel);
    color: var(--g-accent);
  }
}

.message-block__chars {
  margin-left: auto;
  font-size: 11px;
  color: var(--g-muted);
}

.message-block__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
}

.message-block__body--clip {
  max-height: 72px;
  overflow: hidden;
  mask-image: linear-gradient(#000 60%, transparent);
}

.message-block__more {
  @include g.focus(-2px);

  padding: 2px 10px 8px;
  color: var(--g-accent);
  font-size: 12px;
}
</style>
