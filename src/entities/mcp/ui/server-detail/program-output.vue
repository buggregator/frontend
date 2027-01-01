<script lang="ts" setup>
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { EventNote, SectionCard } from '@/shared/ui'
import { endText, startLine } from '../../lib/server-words'
import type { McpStart } from '../../types'

// What one run of a program wrote: its stray lines, its stderr, how it ended.
const props = defineProps<{ start: McpStart }>()

const { formatFileSize } = useFormats()
const stderr = computed(() => props.start.stderr?.trimEnd() ?? '')
const stray = computed(() => props.start.stray ?? [])
const moreStray = computed(() => props.start.stray_count - stray.value.length)
const isCut = computed(() => props.start.stderr_size > new Blob([props.start.stderr ?? '']).size)
const end = computed(() => [endText(props.start), startLine({ ...props.start, last_method: null, client: null })].filter(Boolean).join(' '))
</script>

<template>
  <SectionCard
    title="What the program wrote"
    flush
  >
    <!-- It scrolls: the keyboard gets there too. -->
    <div
      class="program-output"
      tabindex="0"
      role="region"
      aria-label="What the program wrote"
      data-test="mcp-program-output"
    >
      <!-- As text, not in the template: its line breaks would be shown. -->
      <p
        class="program-output__dim"
        v-text="`$ ${start.command}`"
      />
      <p
        v-for="(line, i) in stray"
        :key="i"
        class="program-output__stray"
      >
        <span v-text="line" /> <em>stray line: only messages may be here</em>
      </p>
      <p
        v-if="stderr"
        v-text="stderr"
      />
      <p
        v-if="start.error"
        class="program-output__bad"
        v-text="start.error"
      />
      <p
        class="program-output__dim"
        v-text="end || (start.state === 'running' ? 'It has not answered yet.' : 'It is running.')"
      />
    </div>
    <p
      v-if="!start.content"
      class="program-output__foot"
    >
      Contents are not kept: {{ formatFileSize(start.stderr_size) }} on stderr, {{ start.stray_count }} stray lines.
    </p>
    <p
      v-else-if="isCut"
      class="program-output__foot"
    >
      The end of stderr is shown, there were {{ formatFileSize(start.stderr_size) }}.
    </p>
    <p
      v-else-if="!stderr && !stray.length && !start.error"
      class="program-output__foot"
    >
      It wrote nothing to stderr.
    </p>
    <p
      v-if="start.dropped"
      class="program-output__foot"
    >
      {{ start.dropped.toLocaleString('en-US') }} messages did not reach Buggregator. The agent got them all.
    </p>
  </SectionCard>
  <EventNote
    v-if="start.stray_count"
    tone="warn"
    data-test="mcp-stray"
  >
    <b>{{ start.stray_count === 1 ? 'A line' : `${start.stray_count} lines` }} on stdout can break the talk.</b>
    <p>
      There the program may send only messages of the protocol. Print everything else to stderr:
      <code>console.error(…)</code>, not <code>console.log(…)</code>.
      <template v-if="start.content && moreStray > 0">
        The first {{ stray.length }} are shown.
      </template>
    </p>
  </EventNote>
</template>

<style lang="scss" scoped>
.program-output {
  @apply font-mono;

  max-height: 24rem;
  padding: 10px 14px;
  overflow: auto;
  background: var(--code-bg);
  color: var(--code-text);
  font-size: 12.5px;
  font-variant-ligatures: none;
  line-height: 21px;
  overflow-wrap: anywhere;

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  p:not(.program-output__stray),
  span {
    white-space: pre-wrap;
  }

  em {
    @apply font-sans;

    font-size: 12px;
    font-style: normal;
    font-weight: 500;
  }
}

.program-output__stray {
  margin: 0 -14px;
  padding: 0 14px;
  background: var(--err-bg);
  color: var(--err);
}

.program-output__bad {
  color: var(--err);
}

.program-output__dim {
  color: var(--text-3);
}

.program-output__foot {
  padding: 8px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12.5px;
}

code {
  @apply font-mono;

  font-size: 12px;
}
</style>
