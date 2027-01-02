<script lang="ts" setup>
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton, IconSvg } from '@/shared/ui'

// Over the end of the text: what waits below, or what could not load.
defineProps<{ hasError: boolean; waiting: number; hasLatest: boolean }>()
const emit = defineEmits<{ retry: []; latest: [] }>()
</script>

<template>
  <div
    class="chat-float"
    role="status"
  >
    <AppButton
      v-if="hasError"
      data-test="genai-text-retry"
      @click="emit('retry')"
    >
      Could not load a part of the chat. Try again
    </AppButton>
    <AppButton
      v-else-if="waiting"
      variant="primary"
      data-test="genai-new-calls"
      @click="emit('latest')"
    >
      {{ countOf(waiting, 'new call') }}
      <IconSvg
        name="arrow-down"
        size="xs"
      />
    </AppButton>
    <AppButton
      v-else-if="hasLatest"
      data-test="genai-latest"
      @click="emit('latest')"
    >
      Latest
      <IconSvg
        name="arrow-down"
        size="xs"
      />
    </AppButton>
  </div>
</template>

<style lang="scss" scoped>
.chat-float {
  position: sticky;
  bottom: 16px;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 0;

  .app-button {
    box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
  }
}
</style>
