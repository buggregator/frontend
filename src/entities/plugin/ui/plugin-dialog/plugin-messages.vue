<script lang="ts" setup>
import { computed } from 'vue'
import { plainMessageError } from '@/shared/lib/plugin-words'
import { EventNote } from '@/shared/ui'
import type { PluginTry } from '../../types'
import { PluginCard } from '../plugin-card'
import { WireView } from '../wire-view'

// What a plugin with a port made of the bytes: each message with its card and
// the reply its sender would get.
const props = defineProps<{ result: PluginTry; name: string; source: string }>()

const messages = computed(() => props.result.messages ?? [])
</script>

<template>
  <div class="plugin-messages">
    <EventNote
      v-if="result.warnings.length"
      tone="warn"
    >
      {{ result.warnings.join('. ') }}
    </EventNote>

    <section
      v-for="(message, i) in messages"
      :key="i"
      class="plugin-messages__one"
      :aria-label="`Message ${i + 1}`"
      data-test="plugin-message-tried"
    >
      <h3
        v-if="messages.length > 1"
        class="plugin-messages__title"
      >
        Message {{ i + 1 }}
      </h3>
      <EventNote
        v-if="message.error"
        tone="err"
        data-test="plugin-message-error"
      >
        <b>The plugin could not read it.</b> {{ plainMessageError(message.error, source) }}
        <p class="plugin-messages__lua">
          {{ message.error }}
        </p>
      </EventNote>
      <EventNote
        v-if="message.warnings.length"
        tone="warn"
      >
        {{ message.warnings.join('. ') }}
      </EventNote>
      <div
        v-if="!message.error"
        class="plugin-messages__pair"
      >
        <div>
          <PluginCard
            v-if="message.card"
            :card="message.card"
            :name="name"
          />
          <p
            v-else
            class="plugin-messages__none"
          >
            No card for this message.
          </p>
        </div>
        <div data-test="plugin-reply">
          <h4 class="plugin-messages__title">
            Reply
          </h4>
          <WireView
            v-if="message.reply"
            label="Reply"
            :bytes="message.reply"
          />
          <p
            v-else
            class="plugin-messages__none"
          >
            The sender gets no answer.
          </p>
          <p
            v-if="message.close"
            class="plugin-messages__none"
          >
            Then the connection is closed.
          </p>
        </div>
      </div>
      <details
        class="plugin-messages__sent"
        :open="!!message.error"
      >
        <summary>What was sent</summary>
        <WireView
          label="What was sent"
          :bytes="message.bytes"
        />
      </details>
    </section>

    <EventNote
      v-if="result.error"
      tone="err"
      data-test="plugin-try-error"
    >
      <b>{{ messages.length ? 'The rest could not be read.' : 'No message could be read.' }}</b>
      {{ plainMessageError(result.error, source) }}
      <p class="plugin-messages__lua">
        {{ result.error }}
      </p>
    </EventNote>
    <div
      v-if="result.rest"
      data-test="plugin-rest"
    >
      <h3 class="plugin-messages__title">
        Not read
      </h3>
      <WireView
        label="Not read"
        :bytes="result.rest"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.plugin-messages {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.plugin-messages__one {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;

  & + & {
    padding-top: 14px;
    border-top: 1px solid var(--edge);
  }
}

.plugin-messages__title {
  font-size: 13px;
  font-weight: 600;
}

.plugin-messages__pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px 16px;
}

@container (min-width: 420px) {
  .plugin-messages__pair {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  }
}

.plugin-messages__none {
  color: var(--text-3);
  font-size: 12.5px;
}

.plugin-messages__lua {
  @apply font-mono;

  color: var(--err);
  font-size: 12px;
}

.plugin-messages__sent summary {
  width: fit-content;
  color: var(--text-2);
  font-size: 12.5px;
  cursor: pointer;
}
</style>
