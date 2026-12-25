<script lang="ts" setup>
import { computed } from 'vue'
import { monologContextSummary } from '@/entities/monolog'
import {
  SOURCE_LABELS,
  SOURCE_SHORT,
  isErrorLevel,
  logClock,
  logLevelLabel,
  monologParts,
  useKnownTrace,
  type LogLine
} from '@/entities/sentry/lib'
import { RouteName } from '@/shared/types'
import { HighlightText } from '@/shared/ui'
import { ExpandableRow } from '@/shared/ui/expandable-row'
import LogLineDetails from './log-line-details.vue'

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
  // What it unfolds is shown elsewhere on the page.
  isBeside?: boolean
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
const traceId = computed(() => props.line.trace_id || null)
// «trace» only for a trace the server has stored (#9251 rule): SDKs put a
// trace id on lines without tracing. «All lines of this request» needs none.
const traceKnown = useKnownTrace(() => (props.traceSpans ? null : traceId.value))
const spanInTrace = computed(
  () => !!props.line.span_id && !!props.traceSpans?.has(props.line.span_id)
)
</script>

<template>
  <ExpandableRow
    v-model:expanded="expanded"
    class="log-row"
    :class="{ 'log-row--error': isErrorLevel(line.level), 'log-row--picked': isBeside && expanded }"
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
        Span
      </button>
      <RouterLink
        v-else
        :to="{ name: RouteName.SentryTraceDetail, params: { traceId } }"
        class="log-row__trace-link"
        :aria-label="`Trace ${traceId}`"
        data-test="log-trace-link"
      >
        Trace
      </RouterLink>
    </template>

    <template
      v-if="!isBeside"
      #details
    >
      <LogLineDetails :line="line" />
    </template>
  </ExpandableRow>
</template>

<style lang="scss" scoped>
.log-row {
  container: log-row / inline-size;

  @apply py-1.5 border-l-2 border-l-transparent;
}

.log-row--error {
  @apply border-l-red-500;
}

// Opened beside the list: the row is the only mark of it.
// By more classes than the row's own ground and words have in the dark theme.
.log-row.expandable-row--expanded.log-row--picked,
.log-row.expandable-row--expanded.log-row--picked:hover {
  background: var(--chosen);
  color: var(--on-chosen);

  .log-row__time,
  .log-row__level,
  .log-row__source,
  .log-row__origin,
  .log-row__message,
  .log-row__summary,
  .log-row__trace-link {
    color: inherit;
  }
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

// A word, no box: the level is what has to stand out.
.log-row__source {
  @apply font-mono whitespace-nowrap text-gray-500 dark:text-gray-400;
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
</style>
