<script lang="ts" setup>
import { computed } from 'vue'
import { PluginExcerpt, type PluginFile } from '@/entities/plugin'
import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
import { askToFix, errorLine, plainError } from '@/shared/lib/plugin-words'
import { AppButton, CopyButton, EventNote } from '@/shared/ui'

// Why a plugin does not work, or failed on a request: plain words, the message,
// the line of the file, and the ways out.
const props = defineProps<{ plugin: PluginFile; source: string }>()

const failure = computed(() => props.plugin.last_error)
const message = computed(() => props.plugin.error || failure.value?.message || '')
const line = computed(() => errorLine(message.value))
const eventId = computed(() => (props.plugin.state === 'error' ? '' : failure.value?.event ?? ''))

const says = computed(() => {
  const why = plainError(message.value)
  const kept = 'Its requests are kept as HTTP dumps.'
  switch (props.plugin.state) {
    case 'error':
      return {
        tone: 'err' as const,
        head: 'The file cannot be used.',
        text: line.value
          ? `There is a mistake at line ${line.value} or just before it. Save the file again, and Buggregator reads it at once.`
          : `${why} Save the file again, and Buggregator reads it at once.`.trim()
      }
    case 'paused':
      return {
        tone: 'warn' as const,
        head: props.plugin.paused_until
          ? `Paused until ${formatDate(props.plugin.paused_until, 'HH:mm:ss')}.`
          : 'Paused.',
        text: `${why} It rests for a while and does not hold up the others. ${kept} A changed file starts it at once.`.trim()
      }
    case 'stopped':
      return {
        tone: 'err' as const,
        head: 'Stopped after five failures in a row.',
        text: `${why} ${kept} A changed file starts it again.`.trim()
      }
    default:
      return {
        tone: 'warn' as const,
        head: `Failed ${fromNow(failure.value?.at)}.`,
        text: `${why} The request is kept as an HTTP dump.`.trim()
      }
  }
})
</script>

<template>
  <div class="plugin-trouble">
    <EventNote
      :tone="says.tone"
      :icon="plugin.state === 'paused' ? 'pause' : undefined"
      data-test="plugin-trouble"
    >
      <b>{{ says.head }}</b> {{ says.text }}
      <p class="plugin-trouble__message">
        {{ message }}
      </p>
    </EventNote>
    <PluginExcerpt
      v-if="line && source"
      :source="source"
      :line="line"
    />
    <div class="plugin-trouble__actions">
      <AppButton
        v-if="eventId"
        icon="arrow-right"
        :to="`/http-dump/${eventId}`"
        data-test="plugin-open-request"
      >
        Open the request
      </AppButton>
      <CopyButton
        icon="agent"
        label="Copy for your AI agent"
        :text="askToFix({ plugin: plugin.name, message, eventId })"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.plugin-trouble {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

.plugin-trouble__message {
  @apply font-mono;

  color: var(--err);
  font-size: 12px;
}

.plugin-trouble__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
