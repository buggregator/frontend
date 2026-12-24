<script lang="ts" setup>
import { computed } from 'vue'
import { SetupSample } from '@/widgets/ui'
import { xdebugModeText } from '@/entities/xdebug'
import type { XdebugConfig } from '@/entities/xdebug/types'

// The page before the first session: what to put in php.ini, who will step,
// and the breakpoints to set beforehand (slot).
const props = defineProps<{
  config: XdebugConfig
  // Of the setup help.
  sectionId: string
  // «your 2 saved breakpoints»
  savedText: string
}>()
const emit = defineEmits<{ settings: [event: Event] }>()

const port = (addr: string | undefined) => addr?.split(':').pop() ?? ''
const mode = computed(() => xdebugModeText(props.config.mode, port(props.config.ide_addr), props.savedText))
// Older servers have no `mode`: they only pass sessions on, as `proxy` does.
const drivesHere = computed(() => !!props.config.mode && props.config.mode !== 'proxy')
</script>

<template>
  <div
    class="xdebug-waiting"
    data-test="xdebug-waiting"
  >
    <h2 class="xdebug-waiting__title">
      No script is stopped
    </h2>
    <p>
      Buggregator listens for Xdebug on port {{ port(config.addr) }}.
      <template v-if="drivesHere">
        Set a breakpoint here, then send your app a request with <code>XDEBUG_TRIGGER</code>.
      </template>
      <template v-else>
        Send your app a request with <code>XDEBUG_TRIGGER</code>.
      </template>
    </p>

    <SetupSample
      :section-id="sectionId"
      section-title="Xdebug"
      :stacks="['ini', 'docker-php']"
      :known="{ xdebug_port: port(config.addr) }"
      more="All setups, step by step"
    />

    <p>
      Mode <b>{{ mode.mode }}</b>: {{ mode.text }}
    </p>
    <p v-if="drivesHere && config.pause_on_first_line">
      <b>Pause on the first line</b> is on: every new session stops at its first line.
    </p>
    <p v-else-if="drivesHere">
      No breakpoint yet? Turn on
      <button
        type="button"
        class="xdebug-waiting__link"
        @click="emit('settings', $event)"
        v-text="'Pause on the first line'"
      />, run the request, then click line numbers.
    </p>

    <div
      v-if="$slots.default"
      class="xdebug-waiting__card"
    >
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.xdebug-waiting {
  @apply w-full max-w-[652px] mx-auto flex flex-col gap-3.5 px-4 py-10 text-sm;

  color: var(--text-2);

  b {
    color: var(--text);
  }

  code {
    @apply font-mono text-[13px];

    color: var(--text);
  }

  @media (max-width: 639px) {
    @apply py-6;
  }
}

.xdebug-waiting__title {
  @apply text-[22px] leading-tight font-bold tracking-tight;

  color: var(--text);
}

.xdebug-waiting__link {
  @apply underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;

  color: var(--link);
}

// The list of files under the field of a new breakpoint may stand out of the card.
.xdebug-waiting__card {
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);

  :deep(.xdebug-panel) {
    border-bottom: 0;
  }

  :deep(.xdebug-panel__head) {
    border-radius: var(--card-r);
  }
}
</style>
