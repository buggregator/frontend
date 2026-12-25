<script lang="ts" setup>
import { computed, ref } from 'vue'
import {
  CodeSnippet,
  EmailHtmlFrame,
  EmailPreview,
  EmailPreviewDevice,
  SectionCard,
  SegmentedControl,
  type SegmentedOption,
} from '@/shared/ui'
import { isCalendarPart, isHtmlPart } from '../../lib/smtp-parts'
import type { SMTPPart } from '../../types'

// One other version of the body (#6829). Apple Watch and AMP are HTML: the
// same sandboxed frame as the main HTML (AMP scripts do not run) and the
// source; the calendar is iCalendar source; the rest is text.
type Props = {
  part: SMTPPart
}

const props = defineProps<Props>()

const html = computed(() => isHtmlPart(props.part.type))
const language = computed(() => (html.value ? 'html' : 'plaintext'))

type View = 'preview' | 'source'
const view = ref<View>('preview')
const views: SegmentedOption<View>[] = [
  { value: 'preview', label: 'Preview' },
  { value: 'source', label: 'Source' },
]

const isAmp = computed(() => props.part.type.toLowerCase() === 'text/x-amp-html')
// The Apple Watch screen is narrow: the phone frame is the closest.
const device = computed(() =>
  props.part.type.toLowerCase() === 'text/watch-html' ? EmailPreviewDevice.Mobile : EmailPreviewDevice.Desktop
)
</script>

<template>
  <SectionCard flush>
    <div class="smtp-part__bar">
      <span class="smtp-part__type">{{ part.type }}</span>
      <span
        v-if="part.truncated"
        class="smtp-part__note"
        data-test="part-truncated"
      >Cut at 1 MB — the whole message is in Raw</span>
      <span
        v-else-if="isAmp"
        class="smtp-part__note"
      >AMP scripts do not run here: a static view</span>
      <SegmentedControl
        v-if="html"
        v-model="view"
        class="smtp-part__switch"
        :options="views"
        :label="`${part.label} view`"
        size="sm"
      />
    </div>

    <EmailPreview
      v-if="html && view === 'preview'"
      :device="device"
    >
      <EmailHtmlFrame
        class="smtp-part__frame"
        :html="part.content"
        :title="`${part.label} preview`"
      />
    </EmailPreview>

    <CodeSnippet
      v-else-if="html || isCalendarPart(part.type)"
      :language="language"
      :code="part.content"
      wrap
    />

    <pre
      v-else
      class="smtp-part__text"
    >{{ part.content }}</pre>
  </SectionCard>
</template>

<style lang="scss" scoped>
.smtp-part__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-bottom: 1px solid var(--edge);
  font-size: 12px;
}

.smtp-part__type {
  @apply font-mono;

  color: var(--text-3);
}

.smtp-part__note {
  color: var(--warn);
}

.smtp-part__switch {
  margin-left: auto;
}

.smtp-part__frame {
  width: 100%;
  height: 100%;
}

.smtp-part__text {
  @apply font-mono;

  padding: 12px 14px;
  font-size: 13px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
