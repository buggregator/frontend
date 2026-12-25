<script lang="ts" setup>
import { computed, ref } from 'vue'
import { MonologBody, hasEntries } from '@/entities/monolog'
import { attributeEntries, logLineText, monologParts, type LogLine } from '@/entities/sentry/lib'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { RouteName } from '@/shared/types'
import { AppButton } from '@/shared/ui'

// The whole of one log line: its message, Monolog's context and extra or the
// attributes, and the request it belongs to. Under its row, or beside the list.
type Props = { line: LogLine }

const props = defineProps<Props>()
const isMonolog = computed(() => props.line.source === 'monolog')
const parts = computed(() => (isMonolog.value ? monologParts(props.line) : null))
const attributes = computed(() => (isMonolog.value ? [] : attributeEntries(props.line.attributes)))
const traceId = computed(() => props.line.trace_id || null)

const copied = ref<'idle' | 'done' | 'failed'>('idle')
let timer: ReturnType<typeof setTimeout> | undefined
const copy = async () => {
  clearTimeout(timer)
  try {
    await copyTextToClipboard(logLineText(props.line))
    copied.value = 'done'
  } catch {
    copied.value = 'failed'
  }
  timer = setTimeout(() => (copied.value = 'idle'), 2000)
}
</script>

<template>
  <div
    class="log-row__details"
    data-test="log-details"
  >
    <MonologBody
      v-if="parts"
      class="log-row__body"
      :message="line.body"
      :context="hasEntries(parts.context) ? parts.context : null"
      :extra="hasEntries(parts.extra) ? parts.extra : null"
    />
    <div
      v-else
      class="log-row__body log-row__box"
    >
      <pre class="log-row__full">{{ line.body }}</pre>
      <dl
        v-if="attributes.length"
        class="log-row__attrs"
        aria-label="Attributes"
        data-test="log-attributes"
      >
        <template
          v-for="[key, value] in attributes"
          :key="key"
        >
          <dt>{{ key }}</dt>
          <dd>{{ value }}</dd>
        </template>
      </dl>
    </div>

    <aside class="log-row__side">
      <section
        v-if="traceId"
        class="log-row__request"
        aria-label="Same request"
        data-test="log-same-request"
      >
        <h3 class="log-row__side-title">
          Same request
        </h3>
        <dl class="log-row__facts">
          <dt>trace</dt>
          <dd
            class="log-row__trace"
            :title="traceId"
          >
            {{ traceId }}
          </dd>
          <dt>logs</dt>
          <dd>
            <RouterLink
              :to="{ name: RouteName.Logs, query: { trace: traceId, window: 'all' } }"
              class="log-row__link"
              data-test="log-trace-logs"
            >
              All lines of this request
            </RouterLink>
          </dd>
        </dl>
      </section>

      <div class="log-row__buttons">
        <AppButton
          data-test="log-copy"
          @click="copy"
        >
          {{
            copied === 'done' ? 'Copied' : copied === 'failed' ? 'Could not copy' : 'Copy line'
          }}
        </AppButton>
      </div>
    </aside>
  </div>
</template>

<style lang="scss" scoped>
.log-row__details {
  @apply grid gap-3 pb-1;
}

// Two columns where the row has room for both: in a pane the window says nothing.
@container log-row (min-width: 700px) {
  .log-row__details {
    grid-template-columns: minmax(0, 1fr) 18rem;
  }
}

.log-row__body {
  @apply min-w-0;
}

.log-row__box {
  @apply rounded overflow-hidden text-xs;
  @apply bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700;
}

.log-row__full {
  @apply m-0 px-3 py-2 font-mono whitespace-pre-wrap break-words text-gray-800 dark:text-gray-200;
}

.log-row__attrs {
  @apply grid gap-x-3 gap-y-0.5 px-3 py-2 font-mono border-t border-gray-200 dark:border-gray-700;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);

  dt {
    @apply text-gray-500 dark:text-gray-400 truncate;
  }

  dd {
    @apply min-w-0 break-words text-gray-800 dark:text-gray-200;
  }
}

.log-row__side {
  @apply flex flex-col gap-3 min-w-0 text-xs;
}

.log-row__side-title {
  @apply mb-1.5 text-2xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400;
}

.log-row__facts {
  @apply grid gap-x-3 gap-y-1;
  grid-template-columns: auto minmax(0, 1fr);

  dt {
    @apply text-gray-500 dark:text-gray-400;
  }

  dd {
    @apply min-w-0;
  }
}

.log-row__trace {
  @apply font-mono truncate text-gray-700 dark:text-gray-300;
}

.log-row__link {
  @apply text-blue-700 dark:text-blue-300 underline underline-offset-2 hover:text-blue-900 dark:hover:text-blue-200 rounded-sm;

  &:focus-visible {
    @apply outline-none ring-2 ring-blue-600 dark:ring-blue-400;
  }
}

.log-row__buttons {
  @apply flex flex-wrap gap-2;
}

</style>
