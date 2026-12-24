<script lang="ts" setup>
import { SetupHelpButton } from '@/widgets/ui'
import { IconSvg } from '@/shared/ui'

// The page's actions: Clear and setup help.
defineProps<{ withHelp: boolean }>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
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
