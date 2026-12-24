<script lang="ts" setup>
import { computed, defineAsyncComponent, ref } from 'vue'
import { AppButton, CodeSnippet } from '@/shared/ui'
import { fillCode } from './fill'
import content from './setup-help.json'
import type { SetupContent } from './types'
import { useSetupStack } from './use-setup-prefs'
import { useSetupValues } from './use-setup-values'

// The settings of a section alone, with this server's values, where the page
// says the rest itself; the whole guide opens beside it.
type Props = {
  sectionId: string
  sectionTitle: string
  // What the guide has more than this sample.
  more: string
}
const props = defineProps<Props>()

const { values } = useSetupValues()
const { stack } = useSetupStack()
const sample = computed(() => {
  const stacks = (content as SetupContent).sections.find((s) => s.id === props.sectionId)?.stacks
  return stacks?.find((s) => s.id === stack.value) ?? stacks?.[0]
})
const code = computed(() => fillCode(sample.value?.code ?? '', values.value))

const SetupHelpPanel = defineAsyncComponent(() => import('./setup-help-panel.vue'))
const isOpen = ref(false)
</script>

<template>
  <div
    v-if="sample"
    class="setup-sample"
  >
    <CodeSnippet
      :code="code.text"
      :marks="code.marks"
      :title="sample.file"
      :language="sample.lang"
    />
    <AppButton
      icon="book"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      data-test="setup-sample-more"
      @click="isOpen = true"
    >
      {{ more }}
    </AppButton>
    <SetupHelpPanel
      v-if="isOpen"
      :section-id="sectionId"
      :section-title="sectionTitle"
      @close="isOpen = false"
    />
  </div>
</template>

<style lang="scss" scoped>
.setup-sample {
  @apply flex flex-col items-start gap-2;

  .code-snippet {
    @apply w-full;
  }
}
</style>
