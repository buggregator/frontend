<script lang="ts" setup>
import { AppButton } from '@/shared/ui'

// The way through the chats of the list.
defineProps<{ previous: string; next: string }>()
const emit = defineEmits<{ go: [chatId: string] }>()
</script>

<template>
  <AppButton
    icon="chevron-up"
    icon-only
    label="Previous chat"
    class="chat-controls__step"
    :disabled="!previous"
    @click="emit('go', previous)"
  />
  <AppButton
    icon="chevron-down"
    icon-only
    label="Next chat"
    class="chat-controls__step"
    :disabled="!next"
    @click="emit('go', next)"
  />
</template>

<style lang="scss" scoped>
@media (max-width: 767px) {
  .chat-controls__step.chat-controls__step {
    display: none;
  }
}
</style>
