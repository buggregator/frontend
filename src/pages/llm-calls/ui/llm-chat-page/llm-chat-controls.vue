<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'

// The way through the chats of the list.
defineProps<{ previous: string; next: string }>()
const emit = defineEmits<{ go: [chatId: string] }>()
</script>

<template>
  <button
    type="button"
    class="action-btn chat-controls__step"
    aria-label="Previous chat"
    title="Previous chat"
    :disabled="!previous"
    @click="emit('go', previous)"
  >
    <IconSvg
      name="chevron-up"
      class="action-btn__icon"
    />
  </button>
  <button
    type="button"
    class="action-btn chat-controls__step"
    aria-label="Next chat"
    title="Next chat"
    :disabled="!next"
    @click="emit('go', next)"
  >
    <IconSvg
      name="chevron-down"
      class="action-btn__icon"
    />
  </button>
</template>

<style lang="scss" scoped>
.chat-controls__step:disabled {
  opacity: 0.4;
  pointer-events: none;
}

@media (max-width: 767px) {
  .chat-controls__step {
    display: none;
  }
}
</style>
