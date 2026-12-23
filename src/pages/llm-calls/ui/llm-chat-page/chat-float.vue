<script lang="ts" setup>
import { countOf } from '@/entities/genai'
import { IconSvg } from '@/shared/ui'

// Over the end of the text: what waits below, or what could not load.
defineProps<{ hasError: boolean; waiting: number; hasLatest: boolean }>()
const emit = defineEmits<{ retry: []; latest: [] }>()
</script>

<template>
  <div
    class="chat-float"
    role="status"
  >
    <button
      v-if="hasError"
      type="button"
      data-test="genai-text-retry"
      @click="emit('retry')"
    >
      Could not load a part of the chat. Try again
    </button>
    <button
      v-else-if="waiting"
      type="button"
      class="chat-float__new"
      data-test="genai-new-calls"
      @click="emit('latest')"
    >
      {{ countOf(waiting, 'new call') }}
      <IconSvg
        name="arrow-down"
        size="xs"
      />
    </button>
    <button
      v-else-if="hasLatest"
      type="button"
      data-test="genai-latest"
      @click="emit('latest')"
    >
      Latest
      <IconSvg
        name="arrow-down"
        size="xs"
      />
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.chat-float {
  position: sticky;
  bottom: 16px;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 0;

  button {
    @include g.button;

    box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
  }

  .chat-float__new,
  .chat-float__new:hover {
    border-color: #2563eb;
    background: #2563eb;
    color: #fff;
    font-weight: 600;
  }
}
</style>
