<script lang="ts" setup>
import { SetupHelpButton } from '@/widgets/ui'
import { AppButton } from '@/shared/ui'

// The page's actions: Clear and setup help.
defineProps<{ withHelp: boolean }>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
  <AppButton
    icon="trash-bin"
    variant="danger"
    title="Delete all LLM calls"
    aria-label="Delete all LLM calls"
    data-test="genai-clear"
    @click="emit('clear')"
  >
    <span class="header-word">Clear</span>
  </AppButton>
  <SetupHelpButton
    v-if="withHelp"
    section-id="llm-calls"
    section-title="LLM calls"
  />
</template>
