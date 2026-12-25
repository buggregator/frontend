<script lang="ts" setup>
import { ref } from 'vue'
import { lazyWindow } from '@/shared/lib/lazy-window'
import { AppButton } from '@/shared/ui'

// «How to connect» in a section's header, when the section has events (#5941):
// an icon button, last in the header, the words in its tooltip (#5999).
type Props = {
  sectionId: string
  sectionTitle: string
}

defineProps<Props>()

const SetupHelpPanel = lazyWindow(() => import('./setup-help-panel.vue').then((m) => m.default))
const isOpen = ref(false)
</script>

<template>
  <!-- An open book (designer, #5999): the funnel's weight. -->
  <AppButton
    icon="book"
    icon-only
    class="setup-help-button"
    label="How to connect"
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

<style lang="scss" scoped>
// Pressed as long as its panel is open; the header has a ground of its own for icon buttons.
.app-button.app-button--icon.setup-help-button[aria-expanded='true'] {
  background: var(--btn-hover);
  color: var(--btn-text);
}
</style>
