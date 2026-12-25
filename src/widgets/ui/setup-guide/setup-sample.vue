<script lang="ts" setup>
import { computed, ref } from 'vue'
import { lazyWindow } from '@/shared/lib/lazy-window'
import { AppButton, CodeSnippet } from '@/shared/ui'
import { fillCode, fillText } from './fill'
import content from './setup-help.json'
import type { SetupContent } from './types'
import { useSetupStack } from './use-setup-prefs'
import { useSetupValues } from './use-setup-values'

// The settings of a section alone, with this server's values, where the page
// says the rest itself; the whole guide opens beside it.
type Props = {
  sectionId: string
  sectionTitle: string
  // Its stacks that fit the page. The chosen one of all setup help is shown
  // when it is among them, else the first.
  stacks: string[]
  // Values the page knows better than the settings, by their name in the code.
  known?: Record<string, string>
  // What the guide has more than this sample.
  more: string
}
const props = withDefaults(defineProps<Props>(), { known: () => ({}) })

const setup = useSetupValues()
const values = computed(() => ({ ...setup.values.value, ...props.known }))
const { stack } = useSetupStack()
const sample = computed(() => {
  const section = (content as SetupContent).sections.find((s) => s.id === props.sectionId)
  const fit = section?.stacks.filter((s) => props.stacks.includes(s.id))
  return fit?.find((s) => s.id === stack.value) ?? fit?.[0]
})
const code = computed(() => fillCode(sample.value?.code ?? '', values.value))

const SetupHelpPanel = lazyWindow(() => import('./setup-help-panel.vue').then((m) => m.default))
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
    <p
      v-if="sample.hint"
      class="setup-sample__hint"
    >
      {{ fillText(sample.hint, values) }}
    </p>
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

.setup-sample__hint {
  color: var(--text-3);
  font-size: 12px;
}
</style>
