<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'
import { AppHeader, IconSvg } from '@/shared/ui'

// The chat page's header: the way back to the list, and through its chats.
defineProps<{ title: string; list: RouteLocationRaw; previous: string; next: string }>()
const emit = defineEmits<{ go: [chatId: string] }>()
</script>

<template>
  <AppHeader keep-title>
    <RouterLink
      :to="{ name: RouteName.Home }"
      class="nav__crumb chat-header__wide"
    >
      Home
    </RouterLink>
    <span
      class="nav__sep chat-header__wide"
      aria-hidden="true"
    >/</span>
    <RouterLink
      :to="list"
      class="nav__crumb"
    >
      LLM calls
    </RouterLink>
    <span
      class="nav__sep"
      aria-hidden="true"
    >/</span>
    <span
      class="nav__current chat-header__title"
      :title="title"
    >{{ title }}</span>
    <template #controls>
      <button
        type="button"
        class="action-btn chat-header__step"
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
        class="action-btn chat-header__step"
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
  </AppHeader>
</template>

<style lang="scss" scoped>
.chat-header__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chat-header__step:disabled {
  opacity: 0.4;
  pointer-events: none;
}

@media (max-width: 767px) {
  .chat-header__wide,
  .chat-header__step {
    display: none;
  }
}
</style>
