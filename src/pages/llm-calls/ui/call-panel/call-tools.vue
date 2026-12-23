<script lang="ts" setup>
import type { GenAITool } from '@/entities/genai'
import { CodeSnippet } from '@/shared/ui'

// The tools the model could call, with the JSON Schema of their arguments.
defineProps<{ tools: GenAITool[] }>()
</script>

<template>
  <p
    v-if="!tools.length"
    class="call-tools__none"
  >
    No tools were offered to the model in this call.
  </p>
  <section
    v-for="(tool, i) in tools"
    :key="i"
    class="call-tools__tool"
  >
    <h3>{{ tool.name || tool.type }}</h3>
    <p v-if="tool.description">
      {{ tool.description }}
    </p>
    <CodeSnippet
      v-if="tool.parameters"
      :code="JSON.stringify(tool.parameters, null, 2)"
      language="json"
      max-height="320px"
    />
  </section>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.call-tools__none {
  font-size: 13px;
  color: var(--g-muted);
}

.call-tools__tool {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--g-muted);

  h3 {
    @include g.mono(13px);

    font-weight: 600;
    color: var(--g-strong);
  }
}
</style>
