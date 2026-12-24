<script lang="ts" setup>
import { defineAsyncComponent, ref } from 'vue'
import { AppButton } from '@/shared/ui'

// «How to set up» in a section's header, when the section has events (#5941):
// an icon button, last in the header, the words in its tooltip (#5999).
type Props = {
  sectionId: string
  sectionTitle: string
}

defineProps<Props>()

const SetupHelpPanel = defineAsyncComponent(() => import('./setup-help-panel.vue'))
const isOpen = ref(false)
</script>

<template>
  <!-- An open book (designer, #5999): the funnel's weight. -->
  <AppButton
    icon="book"
    icon-only
    label="How to set up"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    data-test="setup-help-button"
    @click="isOpen = true"
  />
  <SetupHelpPanel
    v-if="isOpen"
    :section-id="sectionId"
    :section-title="sectionTitle"
    @close="isOpen = false"
  />
</template>
