<script lang="ts" setup>
import { SetupHelpButton } from '@/widgets/ui'
import { RouteName } from '@/shared/types'
import { AppHeader, HeaderCount, IconSvg } from '@/shared/ui'

// The page's header: where it is, how many chats match, Clear and setup help.
defineProps<{ withHelp: boolean; count: number | null }>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
  <AppHeader keep-title>
    <RouterLink
      :to="{ name: RouteName.Home }"
      class="llm-header__crumb"
    >
      Home
    </RouterLink>
    <span
      class="llm-header__crumb llm-header__sep"
      aria-hidden="true"
    >/</span>
    <span class="llm-header__current">LLM calls</span>
    <HeaderCount
      v-if="count !== null"
      :shown="count"
    />
    <template #controls>
      <button
        type="button"
        class="action-btn action-btn--danger"
        title="Delete all LLM calls"
        aria-label="Delete all LLM calls"
        data-test="genai-clear"
        @click="emit('clear')"
      >
        <IconSvg
          name="trash-bin"
          class="action-btn__icon"
        />
        <span class="action-btn__text">Clear</span>
      </button>
      <SetupHelpButton
        v-if="withHelp"
        section-id="llm-calls"
        section-title="LLM calls"
      />
    </template>
  </AppHeader>
</template>

<style lang="scss" scoped>
.llm-header__crumb {
  @apply text-gray-500 dark:text-gray-400;
}

.llm-header__sep {
  @apply mx-1.5;
}

.llm-header__current {
  @apply font-semibold text-gray-900 dark:text-gray-100;
}
</style>
