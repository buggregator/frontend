<script lang="ts" setup>
import { computed, ref } from 'vue'
import { MonologBody, hasEntries, monologContextSummary } from '@/entities/monolog'
import {
  SOURCE_LABELS,
  SOURCE_SHORT,
  attributeEntries,
  isErrorLevel,
  logClock,
  logLevelLabel,
  logLineText,
  monologParts,
  useKnownTrace,
  type LogLine
} from '@/entities/sentry/lib'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { RouteName } from '@/shared/types'
import { HighlightText, IconSvg } from '@/shared/ui'
import { ExpandableRow } from '@/shared/ui/expandable-row'

// One line of the Logs page, whatever sent it (#9258, design #9236 A): time,
// level, source, channel or service, message (search words marked), a short
// context, «trace». It unfolds into the whole message with Monolog's
// context and extra, or the Sentry / OTel attributes, and the request the
// line belongs to. The Logs page's rows and a trace's «Related logs».
type Props = {
  line: LogLine
  // Search words to mark in the message.
  terms?: string[]
  // Inside a trace page (#6533 related-logs): its spans; a line of one of them
  // gets a «span» button, and no line links to the same trace.
  traceSpans?: Set<string> | null
}

const props = withDefaults(defineProps<Props>(), { terms: () => [], traceSpans: null })
const emit = defineEmits<{ span: [spanId: string] }>()
const expanded = defineModel<boolean>('expanded', { default: false })

const isMonolog = computed(() => props.line.source === 'monolog')
const time = computed(() => logClock(props.line.timestamp))
// The first line only: the row stays one line high.
const message = computed(() => props.line.body.split('\n', 1)[0])
const origin = computed(() => props.line.channel || props.line.service_name)
const parts = computed(() => (isMonolog.value ? monologParts(props.line) : null))
const summary = computed(() => (parts.value ? monologContextSummary(parts.value.context) : ''))
const attributes = computed(() => (isMonolog.value ? [] : attributeEntries(props.line.attributes)))
const traceId = computed(() => props.line.trace_id || null)
// «trace» only for a trace the server has stored (#9251 rule): SDKs put a
// trace id on lines without tracing. «All lines of this request» needs none.
const traceKnown = useKnownTrace(() => (props.traceSpans ? null : traceId.value))
const spanInTrace = computed(
  () => !!props.line.span_id && !!props.traceSpans?.has(props.line.span_id)
)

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
  <ExpandableRow
    v-model:expanded="expanded"
    class="log-row"
    :class="{ 'log-row--error': isErrorLevel(line.level) }"
    :data-level="line.level"
    :data-source="line.source"
  >
    <div class="log-row__line">
      <time
        class="log-row__time"
        :datetime="line.timestamp"
      >{{ time }}</time>
      <span
        class="log-row__level"
        :class="`log-row__level--${line.level}`"
        :title="line.level_name || undefined"
        data-test="log-level"
      >{{ logLevelLabel(line.level) }}</span>
      <span
        class="log-row__source"
        :title="SOURCE_LABELS[line.source]"
        data-test="log-source"
      >{{
        SOURCE_SHORT[line.source]
      }}</span>
      <span
        class="log-row__origin"
        :title="origin"
        data-test="log-origin"
      >{{ origin }}</span>
      <span
        class="log-row__message"
        data-test="log-message"
      ><HighlightText
        :text="message"
        :terms="terms"
      /></span>
      <span
        v-if="summary"
        class="log-row__summary"
        :title="summary"
      >{{ summary }}</span>
    </div>

    <template
      v-if="spanInTrace || (!traceSpans && traceId && traceKnown)"
      #actions
    >
      <button
        v-if="spanInTrace"
        type="button"
        class="log-row__trace-link"
        title="Show this span in the waterfall"
        data-test="log-span"
        @click="emit('span', line.span_id)"
      >
        span <IconSvg
          name="arrow-right"
          size="xs"
        />
      </button>
      <RouterLink
        v-else
        :to="{ name: RouteName.SentryTraceDetail, params: { traceId } }"
        class="log-row__trace-link"
        :aria-label="`Trace ${traceId}`"
        data-test="log-trace-link"
      >
        trace <IconSvg
          name="arrow-right"
          size="xs"
        />
      </RouterLink>
    </template>

    <template #details>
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
            <button
              type="button"
              class="log-row__button"
              data-test="log-copy"
              @click="copy"
            >
              {{
                copied === 'done' ? 'Copied' : copied === 'failed' ? 'Could not copy' : 'Copy line'
              }}
            </button>
          </div>
        </aside>
      </div>
    </template>
  </ExpandableRow>
</template>

<style lang="scss" scoped>
.log-row {
  @apply py-1.5 border-l-2 border-l-transparent;
}

.log-row--error {
  @apply border-l-red-500;
}

.log-row__line {
  @apply grid flex-1 min-w-0 items-baseline gap-x-3 gap-y-0.5 text-xs;
  grid-template-columns: 6.75rem 3.25rem 4.25rem 7rem minmax(0, 1fr) auto;
}

.log-row__time {
  @apply font-mono text-gray-500 dark:text-gray-400 tabular-nums whitespace-nowrap;
}

.log-row__level {
  @apply font-mono font-semibold text-gray-600 dark:text-gray-300;
}

.log-row__level--trace,
.log-row__level--debug {
  @apply font-normal text-gray-500 dark:text-gray-400;
}

.log-row__level--info {
  @apply text-blue-700 dark:text-blue-300;
}

.log-row__level--warn {
  @apply text-amber-700 dark:text-amber-400;
}

.log-row__level--error,
.log-row__level--fatal {
  @apply text-red-700 dark:text-red-400;
}

.log-row__source {
  @apply justify-self-start px-1 rounded-sm font-mono text-2xs leading-4 whitespace-nowrap;
  @apply border border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400;
}

.log-row__origin {
  @apply font-mono truncate text-gray-600 dark:text-gray-400;
}

.log-row__message {
  @apply font-mono truncate text-gray-800 dark:text-gray-200;
}

.log-row__summary {
  @apply font-mono truncate text-2xs text-gray-500 dark:text-gray-400 max-w-[16rem] text-right;
}

.log-row__trace-link {
  @apply text-xs whitespace-nowrap text-blue-700 dark:text-blue-300 hover:underline rounded-sm;

  &:focus-visible {
    @apply outline-none ring-2 ring-blue-600 dark:ring-blue-400;
  }
}

// Phones and narrow panes: time, level and source, then the message wrapped.
@media (max-width: 767px) {
  .log-row__line {
    grid-template-columns: auto auto minmax(0, 1fr);
  }

  .log-row__origin,
  .log-row__summary {
    @apply hidden;
  }

  .log-row__message {
    @apply col-span-3 whitespace-normal break-words;
  }
}

.log-row__details {
  @apply grid gap-3 pb-1;
}

@media (min-width: 1024px) {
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

.log-row__button {
  @apply h-7 px-2.5 rounded text-xs font-medium;
  @apply bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200;
  @apply hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors;

  &:focus-visible {
    @apply outline-none ring-2 ring-blue-600 dark:ring-blue-400;
  }
}
</style>
