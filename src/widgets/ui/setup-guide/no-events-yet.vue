<script lang="ts" setup>
import { ref } from 'vue'
import { StatusPanel } from '@/shared/ui'
import { SetupHelpPanel } from './lazy-help-panel'

// A section that has received nothing yet: what will be here, and the way to
// its setup help. `#mark`: the tile of the type.
type Props = {
  // Of the setup help.
  sectionId: string
  sectionTitle: string
  title: string
  text?: string
}
withDefaults(defineProps<Props>(), {
  text: 'They show up here by themselves, the moment your app sends one.'
})

const isOpen = ref(false)
</script>

<template>
  <StatusPanel
    :title="title"
    :text="text"
    action-label="How to connect"
    action-icon="book"
    data-test="no-events-yet"
    @action="isOpen = true"
  >
    <template
      v-if="$slots.mark"
      #mark
    >
      <slot name="mark" />
    </template>
  </StatusPanel>
  <SetupHelpPanel
    v-if="isOpen"
    :section-id="sectionId"
    :section-title="sectionTitle"
    @close="isOpen = false"
  />
</template>
