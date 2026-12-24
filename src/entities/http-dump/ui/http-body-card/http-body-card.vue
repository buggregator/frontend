<script lang="ts" setup>
import { computed, ref, toRef } from 'vue'
import {
  AppButton,
  CodeSnippet,
  CopyButton,
  SectionCard,
  SegmentedControl,
  type SegmentedOption
} from '@/shared/ui'
import { JsonTreeView, useJsonTree } from '@/shared/ui/json-tree-view'
import { openHtml } from '../../lib/open-html'

// A body as a tree, formatted or raw; a page as it looks or its source.
type Props = {
  body: string
  language: string
}
type Mode = 'tree' | 'pretty' | 'raw' | 'page' | 'source'

const props = defineProps<Props>()

const { parsed, isJson } = useJsonTree(toRef(props, 'body'))

const JSON_MODES: SegmentedOption<Mode>[] = [
  { value: 'tree', label: 'Tree' },
  { value: 'pretty', label: 'Pretty' },
  { value: 'raw', label: 'Raw' }
]
const HTML_MODES: SegmentedOption<Mode>[] = [
  { value: 'page', label: 'Preview' },
  { value: 'source', label: 'Source' }
]
const modes = computed(() => {
  if (isJson.value) return JSON_MODES
  return props.language === 'html' ? HTML_MODES : []
})
const picked = ref<Mode | null>(null)
// The body may change in place: a choice it does not have falls back.
const mode = computed(
  () => modes.value.find((m) => m.value === picked.value)?.value ?? modes.value[0]?.value ?? 'raw'
)

const pretty = computed(() => (mode.value === 'pretty' ? JSON.stringify(parsed.value, null, 2) : ''))
</script>

<template>
  <SectionCard
    title="Body"
    flush
  >
    <template #actions>
      <AppButton
        v-if="mode === 'page'"
        variant="quiet"
        icon="external"
        icon-only
        label="Open in a new tab"
        @click="openHtml(body)"
      />
      <SegmentedControl
        v-if="modes.length"
        :options="modes"
        :model-value="mode"
        label="Body view"
        size="sm"
        @update:model-value="picked = $event"
      />
      <CopyButton
        icon-only
        :text="body"
        label="Copy the body"
      />
    </template>

    <slot name="note" />

    <iframe
      v-if="mode === 'page'"
      :srcdoc="body"
      sandbox=""
      title="Body as a page"
      class="http-body-card__page"
    />
    <JsonTreeView
      v-else-if="mode === 'tree'"
      :value="parsed"
    />
    <CodeSnippet
      v-else
      :language="language"
      :code="mode === 'pretty' ? pretty : body"
      :copyable="false"
      wrap
    />
  </SectionCard>
</template>

<style lang="scss" scoped>
// Pages are drawn for a white ground.
.http-body-card__page {
  display: block;
  width: 100%;
  height: 400px;
  border: 0;
  background: #fff;
}
</style>
