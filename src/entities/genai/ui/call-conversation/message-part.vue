<script lang="ts" setup>
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { CodeSnippet } from '@/shared/ui'
import type { GenAIPart } from '../../types'
import { GenaiLabel } from '../genai-label'

type Props = {
  part: GenAIPart
  // For a result: the tool whose call it answers.
  toolName?: string
}

const props = withDefaults(defineProps<Props>(), { toolName: undefined })

const { formatFileSize } = useFormats()
const isTool = computed(() => ['tool_call', 'tool_call_response'].includes(props.part.type))
const isFile = computed(() => ['blob', 'uri', 'file'].includes(props.part.type))
const value = computed(() =>
  props.part.type === 'tool_call' ? props.part.arguments : props.part.response
)
// Plain text stays text; the rest is JSON.
const code = computed(() =>
  typeof value.value === 'string' ? value.value : JSON.stringify(value.value ?? {}, null, 2)
)
const file = computed(() =>
  [
    props.part.mime_type || props.part.modality || props.part.type,
    props.part.size ? formatFileSize(props.part.size) : '',
    props.part.uri || props.part.file_id || ''
  ].filter(Boolean).join(' · ')
)
</script>

<template>
  <div
    v-if="isTool"
    class="message-part__box"
  >
    <header class="message-part__head">
      <template v-if="part.type === 'tool_call'">
        <GenaiLabel tone="tool">
          tool call
        </GenaiLabel>
        <code>{{ part.name }}</code>
      </template>
      <span v-else>result of <code>{{ toolName ?? part.name ?? 'a tool' }}</code></span>
      <span class="message-part__id">{{ part.id }}</span>
    </header>
    <CodeSnippet
      :code="code"
      :language="typeof value === 'string' ? 'plaintext' : 'json'"
      max-height="320px"
      wrap
    />
  </div>
  <div
    v-else-if="part.type === 'reasoning'"
    class="message-part__box message-part__box--reasoning"
  >
    <GenaiLabel>reasoning</GenaiLabel>
    <p class="message-part__text">
      {{ part.content }}
    </p>
  </div>
  <p
    v-else-if="isFile"
    class="message-part__file"
    title="The bytes are not kept"
  >
    {{ file }}
  </p>
  <p
    v-else-if="part.content"
    class="message-part__text"
  >
    {{ part.content }}
  </p>
  <GenaiLabel v-else>
    {{ part.type }}
  </GenaiLabel>
  <GenaiLabel
    v-if="part.truncated"
    tone="warn"
    class="message-part__cut"
    title="The rest of this part was not captured"
  >
    truncated
  </GenaiLabel>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.message-part__text {
  font-size: 13px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.message-part__box {
  min-width: 0;
  border: 1px solid var(--g-line);
  border-radius: 6px;
  overflow: hidden;
}

.message-part__box--reasoning {
  padding: 6px 10px 8px;

  .message-part__text {
    margin-top: 6px;
    color: var(--g-muted);
    font-style: italic;
  }
}

.message-part__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--g-line);
  font-size: 12px;
  color: var(--g-muted);

  code {
    @include g.mono;

    font-weight: 600;
    color: var(--g-strong);
  }
}

.message-part__id {
  @include g.mono(11px);
  @include g.ellipsis;

  margin-left: auto;
}

.message-part__file {
  @include g.mono;

  align-self: flex-start;
  max-width: 100%;
  padding: 5px 10px;
  border: 1px dashed var(--g-line-2);
  border-radius: 4px;
  color: var(--g-muted);
  overflow-wrap: anywhere;
}

.message-part__cut {
  align-self: flex-start;
}
</style>
