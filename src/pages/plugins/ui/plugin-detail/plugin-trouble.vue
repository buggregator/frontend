<script lang="ts" setup>
import { computed } from 'vue'
import { isPortPlugin, PluginExcerpt, whyPortClosed, type PluginFile } from '@/entities/plugin'
import { formatDate } from '@/shared/lib/formats/date-time'
import {
  asSentence,
  askForOtherPort,
  askToFix,
  askToFixMessage,
  askToRepair,
  errorLine,
  plainError,
  plainMessageError
} from '@/shared/lib/plugin-words'
import { AppButton, CopyButton, EventNote } from '@/shared/ui'

// Why a plugin does not work, or failed on a request, for a person who does not
// know Lua: what happened to the requests, why, what to do. Lua is in «Details».
const props = defineProps<{ plugin: PluginFile; source: string }>()
const emit = defineEmits<{ fix: [] }>()

// It has a port: it gets messages, not requests, and a failed one is a card.
const hasPort = computed(() => isPortPlugin(props.plugin, props.source))
const closed = computed(() => (props.plugin.listen?.reason ? props.plugin.listen : null))

const failure = computed(() => props.plugin.last_error)
// One with a port may take requests too: which of the two it failed on.
const isMessage = computed(() => hasPort.value && failure.value?.via !== 'http')
const message = computed(() => props.plugin.error || failure.value?.message || '')
const line = computed(() => errorLine(message.value))
const eventId = computed(() => (props.plugin.state === 'error' ? '' : (failure.value?.event ?? '')))

const why = (on?: string) =>
  isMessage.value
    ? plainMessageError(message.value, props.source)
    : plainError(message.value, { source: props.source, on }) || asSentence(message.value)

const failedOnSome = () => {
  const { taken, failed } = props.plugin
  if (!failed)
    return { head: `The plugin failed on a ${isMessage.value ? 'message' : 'request'}.`, text: why() }
  const all = taken + failed
  if (hasPort.value && props.plugin.takes) {
    return {
      head: `The plugin could not read ${failed} of ${all} messages and requests.`,
      text: `The last one is kept under ${isMessage.value ? 'Cards' : 'HTTP'}. ${why()}`
    }
  }
  if (hasPort.value) {
    const head = taken
      ? `The plugin works, but it could not read ${failed} of ${all} messages.`
      : 'The plugin could not read any message since Buggregator started.'
    return {
      head,
      text: `${failed === 1 ? 'It is' : 'They are'} kept under Cards with ${failed === 1 ? 'its' : 'their'} bytes. The last one: ${why()}`
    }
  }
  const kept = failed === 1 ? 'It is kept under HTTP.' : 'They are kept under HTTP.'
  const text = `${kept} ${why(failed === 1 ? 'this request' : 'the last one')}`
  if (taken)
    return {
      head: `The plugin works, but ${failed} of ${all} requests did not become a card.`,
      text
    }
  return {
    head:
      all === 1
        ? 'The only request since Buggregator started did not become a card.'
        : `None of the ${all} requests since Buggregator started became a card.`,
    text
  }
}

const says = computed(() => {
  const isBoth = hasPort.value && !!props.plugin.takes
  const kept = isBoth
    ? 'its messages are kept under Cards, not read, and its requests under HTTP'
    : hasPort.value
      ? 'what arrives is kept under Cards, not read'
      : 'its requests are kept under HTTP'
  if (closed.value) {
    return {
      tone: 'err' as const,
      head: `Port ${closed.value.port} is not open, so ${isBoth ? 'no messages reach the plugin. Its requests still do' : 'nothing reaches the plugin'}.`,
      text: `${whyPortClosed(closed.value)} Buggregator tries again every few seconds by itself.`
    }
  }
  switch (props.plugin.state) {
    case 'error': {
      const until = hasPort.value ? 'its port stays closed' : kept
      return {
        tone: 'err' as const,
        head: 'The plugin does not work: Buggregator cannot read its file.',
        text: line.value
          ? `There is a mistake in its text at line ${line.value} or just before it. Until it is fixed, ${until}.`
          : `${why()} Until it is fixed, ${until}.`
      }
    }
    case 'paused':
      return {
        tone: 'warn' as const,
        head: props.plugin.paused_until
          ? `Paused until ${formatDate(props.plugin.paused_until, 'HH:mm:ss')}.`
          : 'Paused.',
        text: `${why()} It rests, so that the other plugins do not wait for it. Until then ${kept}.`
      }
    case 'stopped':
      return {
        tone: 'err' as const,
        head: 'Stopped after five failures in a row.',
        text: `${why()} Until its file is changed, ${kept}.`
      }
    default:
      return { tone: 'warn' as const, ...failedOnSome() }
  }
})

const sentence = computed(() => {
  const failed = { plugin: props.plugin.name, message: message.value, eventId: eventId.value }
  if (closed.value) return askForOtherPort(failed)
  if (props.plugin.state !== 'error' && !isMessage.value) return askToFix(failed)
  if (!hasPort.value) return askToFix(failed)
  return props.plugin.state === 'error' ? askToRepair(failed) : askToFixMessage(failed)
})
</script>

<template>
  <EventNote
    :tone="says.tone"
    :icon="plugin.state === 'paused' ? 'pause' : undefined"
    data-test="plugin-trouble"
  >
    <b>{{ says.head }}</b> {{ says.text }}
    <div class="plugin-trouble__actions">
      <CopyButton
        primary
        icon="agent"
        label="Copy for your AI agent"
        hint="A sentence that asks your agent to fix the plugin"
        :text="sentence"
      />
      <AppButton
        v-if="hasPort && !closed"
        icon="edit"
        title="Change the plugin and try it"
        data-test="plugin-make-it-work"
        @click="emit('fix')"
      >
        Make it work
      </AppButton>
      <AppButton
        v-if="eventId"
        icon="arrow-right"
        :to="`/${isMessage ? 'plugin' : 'http-dump'}/${eventId}`"
        data-test="plugin-open-request"
      >
        Open the {{ isMessage ? 'message' : 'request' }}
      </AppButton>
    </div>
    <details class="plugin-trouble__more">
      <summary>Details</summary>
      <p class="plugin-trouble__message">
        {{ message }}
      </p>
      <p v-if="failure">
        The last failure: {{ formatDate(failure.at) }}
      </p>
      <PluginExcerpt
        v-if="line && source"
        :source="source"
        :line="line"
      />
    </details>
  </EventNote>
</template>

<style lang="scss" scoped>
.plugin-trouble__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.plugin-trouble__more {
  margin-top: 8px;

  summary {
    width: fit-content;
    color: var(--text-2);
    font-size: 12.5px;
    cursor: pointer;
  }

  .plugin-excerpt {
    margin-top: 6px;
    background: var(--card);
  }
}

.plugin-trouble__message {
  @apply font-mono;

  color: var(--err);
  font-size: 12px;
}
</style>
