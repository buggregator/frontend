<script lang="ts" setup>
import { computed } from 'vue'
import { askToFixMessage, plainMessageError, tryLink } from '@/shared/lib/plugin-words'
import { AppButton, CopyButton, EventNote } from '@/shared/ui'

// A message on a port its plugin could not read: what happened, what to do.
// The message of Lua is in «Details».
const props = defineProps<{ plugin: string; error: string; eventId: string }>()

const why = computed(() => plainMessageError(props.error))
</script>

<template>
  <EventNote
    tone="warn"
    data-test="plugin-failed"
  >
    <b>The plugin «{{ plugin }}» could not read this message.</b> {{ why }} The message is kept, its
    bytes are below.
    <div class="plugin-failed__actions">
      <CopyButton
        primary
        icon="agent"
        label="Copy for your AI agent"
        hint="A sentence that asks your agent to fix the plugin"
        :text="askToFixMessage({ plugin, message: error, eventId })"
      />
      <AppButton
        icon="edit"
        :to="tryLink(plugin, eventId)"
        title="Change the plugin and try it on this message"
        data-test="plugin-make-it-work"
      >
        Make it work
      </AppButton>
    </div>
    <details class="plugin-failed__more">
      <summary>Details</summary>
      <p>{{ error }}</p>
    </details>
  </EventNote>
</template>

<style lang="scss" scoped>
.plugin-failed__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.plugin-failed__more {
  margin-top: 8px;

  summary {
    width: fit-content;
    color: var(--text-2);
    font-size: 12.5px;
    cursor: pointer;
  }

  p {
    @apply font-mono;

    color: var(--err);
    font-size: 12px;
  }
}
</style>
