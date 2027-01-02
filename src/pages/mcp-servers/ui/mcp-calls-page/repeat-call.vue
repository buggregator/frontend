<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { KeptCall, type McpCallDetail } from '@/entities/mcp'
import { AppButton, CodeSnippet, EventNote, SkeletonLoader } from '@/shared/ui'
import type { Repeat } from '../../lib'
import { ToolCaller } from '../tool-caller'

// A kept call made once more by the person (#15115, design #14620): its
// arguments to change on the left, the new answer over the old one on the right.
const props = defineProps<{ detail: McpCallDetail; repeat: Repeat; backTo: RouteLocationRaw; isSaving: boolean }>()
const emit = defineEmits<{ download: [] }>()

const THINGS: Record<string, string> = { 'resources/read': 'resource', 'prompts/get': 'prompt' }
const what = computed(() => THINGS[props.detail.call.method] ?? 'tool')

const LEFT = {
  whole: null,
  hidden: { title: 'Some values were hidden before saving.', text: 'Where *** stands, write the real value. Until then nothing is sent.' },
  cut: { title: 'These arguments were too long to be kept whole.', text: 'Write all of them anew.' },
  none: { title: 'The arguments of this call are not kept.', text: 'Only names, times and sizes are written down. Write the arguments anew.' }
}
const can = computed(() => props.detail.repeat)
const left = computed(() => (can.value?.can ? LEFT[can.value.arguments] : null))

// Only the terminal starts a program, by the settings of the person.
const command = computed(() => {
  if (can.value?.why_not !== 'program' || what.value !== 'tool') return ''
  const args = can.value.arguments === 'whole' ? '' : " -args '{…}'"
  return `buggregator mcp repeat ${props.detail.call.id}${args}`
})
</script>

<template>
  <article class="repeat-call">
    <header class="repeat-call__head">
      <AppButton
        variant="quiet"
        icon="arrow-left"
        :to="backTo"
        data-test="mcp-repeat-back"
      >
        Back to the call
      </AppButton>
      <h2 tabindex="-1">
        {{ detail.call.name || detail.call.method }}
      </h2>
    </header>
    <EventNote
      v-if="left"
      tone="warn"
      icon="lock"
      data-test="mcp-repeat-left"
    >
      <b>{{ left.title }}</b>
      <p>{{ left.text }}</p>
    </EventNote>

    <SkeletonLoader
      v-if="can?.can && !repeat.toolCall.session.value"
      variant="card"
      :rows="3"
      aria-label="Loading the form"
    />
    <ToolCaller
      v-else
      :key="detail.call.id"
      :tool-call="repeat.toolCall"
      :server-key="repeat.serverKey"
      :can="can"
      :what="what"
      is-repeat
    >
      <template
        v-if="command"
        #cannot
      >
        <p>In your terminal you can repeat it, in the folder where the agent works:</p>
        <CodeSnippet
          :code="command"
          title="Terminal"
          language="bash"
        />
      </template>
      <template #beside>
        <KeptCall
          :detail="detail"
          :is-saving="isSaving"
          @download="emit('download')"
        />
      </template>
    </ToolCaller>
  </article>
</template>

<style lang="scss" scoped>
.repeat-call {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  container-type: inline-size;
}

.repeat-call__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;

  h2 {
    @apply font-mono;

    min-width: 0;
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;

    &:focus {
      outline: none;
    }
  }
}
</style>
