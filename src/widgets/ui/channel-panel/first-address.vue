<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import { EventTypes } from '@/shared/types'
import { CodeSnippet, tabIdOf, Tabs } from '@/shared/ui'
import { fillCode, fillText } from '../setup-guide/fill'
import content from '../setup-guide/setup-help.json'
import type { SetupContent } from '../setup-guide/types'

// What to put into an app for its first event: the four things people start
// with, each as the setup help has it for its first stack. Every other way in
// is in the list of all setup guides.
const props = defineProps<{ values: Record<string, string> }>()

const { sections } = content as SetupContent
const firstOf = (id: string, label: string, sectionId: string) => ({
  id,
  label,
  stack: sections.find((section) => section.id === sectionId)?.stacks[0]
})
const STARTS = [
  firstOf('errors', 'Errors', EventTypes.Sentry),
  firstOf('mail', 'Mail', EventTypes.Smtp),
  firstOf('logs', 'Logs', EventTypes.Monolog),
  firstOf('dumps', 'Dumps', EventTypes.VarDump)
]

const picked = ref('errors')
const stack = computed(() => STARTS.find((start) => start.id === picked.value)?.stack)
const code = computed(() => fillCode(stack.value?.code ?? '', props.values))
const panelId = `${useId()}-panel`
</script>

<template>
  <div class="first-address">
    <Tabs
      :tabs="STARTS"
      :current="picked"
      label="What to send first"
      :panel-id="panelId"
      @select="picked = $event"
    />
    <div
      :id="panelId"
      role="tabpanel"
      :aria-labelledby="tabIdOf(panelId, picked)"
    >
      <CodeSnippet
        :code="code.text"
        :marks="code.marks"
        :title="`${stack?.label}, ${stack?.file}`"
        :language="stack?.lang"
        max-height="15rem"
      />
      <p
        v-if="stack?.hint"
        class="first-address__hint"
      >
        {{ fillText(stack.hint, values) }}
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.first-address {
  display: grid;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);

  > * {
    min-width: 0;
  }
}

.first-address__hint {
  margin-top: 8px;
  padding: 0 4px 4px;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.5;
}
</style>
