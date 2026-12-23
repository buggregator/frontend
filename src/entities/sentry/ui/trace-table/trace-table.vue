<script lang="ts" setup>
import moment from 'moment'
import { computed, ref } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { RouteName } from '@/shared/types'
import { IconSvg } from '@/shared/ui'
import { SOURCE_LABEL } from '../../lib/otel'
import { spansLabel, splitRequest, traceStatusTone } from '../../lib/trace-label'
import type { SentryTrace } from '../../types'
import { ServiceChain } from '../service-chain'

type TraceSort = 'recent' | 'duration'

// The trace list of the Traces section (#9245, design #9236 A): one row per
// trace, read left to right — did it fail, what was asked, where it went,
// what sent it, how big, how slow, when. Shared with variants B and C.
// selectable (menu variant C, #9246): a click or Enter picks the row for the
// panel beside the list instead of opening the trace; ↑↓ move the pick.
// Ctrl/⌘/Shift-click still opens the trace page.
const props = withDefaults(
  defineProps<{
    traces: SentryTrace[]
    selectable?: boolean
    selectedId?: string | null
    // Beside a panel: no Service and Source columns (they are in the panel).
    compact?: boolean
    // The heads «Duration» and «When» sort the list; none: they are words.
    sort?: TraceSort
  }>(),
  { selectable: false, selectedId: null, compact: false, sort: undefined }
)
const emit = defineEmits<{ select: [trace: SentryTrace]; sort: [sort: TraceSort] }>()

const SORTS: { value: TraceSort; label: string; name: string }[] = [
  { value: 'duration', label: 'Duration', name: 'Duration, slowest first' },
  { value: 'recent', label: 'When', name: 'When, newest first' }
]

const list = ref<HTMLElement | undefined>()

// In the capture phase: RouterLink's own click handler runs first otherwise
// and navigates; it skips an event whose default is prevented.
const onRowClick = (e: MouseEvent, trace: SentryTrace) => {
  if (!props.selectable || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
    return
  e.preventDefault()
  emit('select', trace)
}

const onListKeydown = (e: KeyboardEvent) => {
  if (!props.selectable || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
  const links = Array.from(
    list.value?.querySelectorAll<HTMLElement>('[data-test="trace-row"]') ?? []
  )
  if (!links.length) return
  const at = links.indexOf(document.activeElement as HTMLElement)
  const from = at >= 0 ? at : props.traces.findIndex((t) => t.trace_id === props.selectedId)
  const next = Math.min(links.length - 1, Math.max(0, from + (e.key === 'ArrowDown' ? 1 : -1)))
  e.preventDefault()
  links[next]?.focus()
  const trace = props.traces[next]
  if (trace) emit('select', trace)
}

const STATUS_ICON = { ok: 'check', error: 'error', neutral: 'dot' } as const

// The bars compare the traces on screen: the slowest fills the track.
const maxMs = computed(() => Math.max(1, ...props.traces.map((t) => t.duration_ms ?? 0)))

const rows = computed(() =>
  props.traces.map((trace) => {
    const tone = traceStatusTone(trace.status)
    const request = splitRequest(trace.transaction_name || '')
    const op = request.method || !trace.op || trace.op === 'http.server' ? '' : trace.op
    return {
      trace,
      to: { name: RouteName.SentryTraceDetail, params: { traceId: trace.trace_id } },
      tone,
      statusIcon: STATUS_ICON[tone],
      status: trace.status || 'unset',
      method: request.method,
      route: request.route || trace.trace_id.slice(0, 12),
      op,
      sources: (trace.sources ?? []).map((s) => SOURCE_LABEL[s] ?? s),
      spans: spansLabel(trace.span_count ?? 0),
      errors: trace.error_count ?? 0,
      duration: formatDuration(trace.duration_ms ?? 0, { unit: 'ms', style: 'compact' }),
      barPct: Math.max(2, Math.round(((trace.duration_ms ?? 0) / maxMs.value) * 100)),
      age: moment(trace.received_at).fromNow(true)
    }
  })
)
</script>

<template>
  <div
    class="trace-table"
    :class="{ 'trace-table--compact': compact }"
    data-test="trace-table"
  >
    <div
      class="trace-table__head"
      role="group"
      aria-label="Sort traces"
    >
      <span aria-hidden="true">Status</span>
      <span aria-hidden="true">Request</span>
      <span
        class="trace-table__head-service"
        aria-hidden="true"
      >Service</span>
      <span
        class="trace-table__head-sources"
        aria-hidden="true"
      >Source</span>
      <span
        class="trace-table__num"
        aria-hidden="true"
      >Spans</span>
      <span aria-hidden="true">Errors</span>
      <template
        v-for="s in SORTS"
        :key="s.value"
      >
        <button
          v-if="sort"
          type="button"
          class="trace-table__sort"
          :aria-pressed="sort === s.value"
          :aria-label="s.name"
          :title="s.name"
          :data-test="`trace-sort-${s.value}`"
          @click="emit('sort', s.value)"
        >
          {{ s.label }}
          <IconSvg
            v-if="sort === s.value"
            name="arrow-down"
            size="xs"
          />
        </button>
        <span
          v-else
          class="trace-table__num"
          aria-hidden="true"
        >{{ s.label }}</span>
      </template>
    </div>

    <ul
      ref="list"
      class="trace-table__list"
      @keydown="onListKeydown"
    >
      <li
        v-for="row in rows"
        :key="row.trace.trace_id"
      >
        <RouterLink
          :to="row.to"
          class="trace-table__row"
          :class="{ 'trace-table__row--selected': selectable && row.trace.trace_id === selectedId }"
          :aria-current="selectable && row.trace.trace_id === selectedId ? 'true' : undefined"
          data-test="trace-row"
          :data-trace-id="row.trace.trace_id"
          @click.capture="onRowClick($event, row.trace)"
        >
          <span
            class="trace-table__status"
            :class="`trace-table__status--${row.tone}`"
            data-test="trace-row-status"
          ><IconSvg
            :name="row.statusIcon"
            size="xs"
          /> {{ row.status }}</span>

          <span class="trace-table__request">
            <span
              v-if="row.op"
              class="trace-table__op"
            >{{ row.op }}</span>
            <span
              v-if="row.method"
              class="trace-table__method"
            >{{ row.method }}</span>
            <span class="trace-table__route">{{ row.route }}</span>
          </span>

          <ServiceChain
            v-if="row.trace.services?.length"
            class="trace-table__service"
            :services="row.trace.services"
          />
          <span
            v-else
            class="trace-table__service"
          >—</span>

          <span class="trace-table__sources">
            <span
              v-for="source in row.sources"
              :key="source"
              class="trace-table__source"
            >{{
              source
            }}</span>
          </span>

          <span class="trace-table__spans trace-table__num">{{ row.spans }}</span>

          <span
            v-if="row.errors > 0"
            class="trace-table__errors"
            data-test="trace-row-errors"
          ><IconSvg
             name="error"
             size="xs"
           /> {{ row.errors }}
            {{ row.errors === 1 ? 'error' : 'errors' }}</span>
          <span
            v-else
            class="trace-table__no-errors"
          ><span aria-hidden="true">—</span><span class="sr-only">no errors</span></span>

          <span class="trace-table__duration">
            <span
              class="trace-table__bar"
              aria-hidden="true"
            >
              <span
                class="trace-table__bar-fill"
                :class="{ 'trace-table__bar-fill--error': row.tone === 'error' }"
                :style="{ width: `${row.barPct}%` }"
              />
            </span>
            <span class="trace-table__duration-value">{{ row.duration }}</span>
          </span>

          <span class="trace-table__age trace-table__num">{{ row.age }}</span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
// Columns: status, request, service, source, spans, errors, duration, when.
// Fits 960 px (a 1024 px window beside the menu): the last heads sort.
$cols: minmax(7.5rem, 9.5rem) minmax(9rem, 2fr) minmax(7rem, 1.2fr) minmax(4.5rem, 6rem)
  minmax(4rem, 5rem) minmax(6rem, 7rem) minmax(7rem, 10rem) 6rem;

.trace-table {
  @apply text-xs;
}

.trace-table__head,
.trace-table__row {
  @apply grid items-center gap-x-3 px-4;
  grid-template-columns: $cols;
}

.trace-table__head {
  @apply py-2 text-2xs font-semibold uppercase tracking-wide;
  @apply text-gray-600 dark:text-gray-400;
  @apply border-b border-gray-200 dark:border-gray-700;
}

.trace-table__sort {
  @apply inline-flex items-center justify-end gap-1 -my-1 py-1 rounded-sm;
  @apply uppercase tracking-wide hover:text-gray-900 dark:hover:text-gray-100;

  &[aria-pressed='true'] {
    @apply text-gray-900 dark:text-gray-100;
  }

  &:focus-visible {
    outline: 2px solid var(--f-focus);
    outline-offset: 1px;
  }
}

.trace-table__list > li + li {
  @apply border-t border-gray-200 dark:border-gray-700;
}

.trace-table__row {
  @apply py-2 min-h-[2.5rem];
  @apply text-gray-800 dark:text-gray-200;
  @apply hover:bg-gray-50 dark:hover:bg-gray-800;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400;
}

.trace-table--compact {
  .trace-table__head,
  .trace-table__row {
    @apply gap-x-2;
    grid-template-columns: 7.5rem minmax(8rem, 1fr) 4rem 6rem 7rem 3.5rem;
  }
  .trace-table__head-service,
  .trace-table__head-sources,
  .trace-table__service,
  .trace-table__sources {
    @apply hidden;
  }
}

.trace-table__row--selected {
  @apply bg-blue-50 dark:bg-blue-950/40 ring-1 ring-inset ring-blue-600 dark:ring-blue-400;
}

.trace-table__num {
  @apply text-right;
}

.trace-table__status {
  @apply inline-flex items-center gap-1 justify-self-start px-1.5 py-0.5 rounded-[3px];
  @apply text-2xs font-medium font-mono whitespace-nowrap;
}

.trace-table__status--ok {
  @apply text-green-700 bg-green-50 dark:text-green-300 dark:bg-green-500/10;
}

.trace-table__status--error {
  @apply text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-500/[.12];
}

.trace-table__status--neutral {
  @apply text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-gray-700;
}

.trace-table__request {
  @apply flex items-center gap-1.5 min-w-0 font-mono;
}

.trace-table__op {
  @apply shrink-0 px-1.5 py-0.5 rounded-[3px] text-2xs font-semibold;
  @apply text-violet-700 bg-violet-50 dark:text-violet-300 dark:bg-violet-500/[.14];
}

.trace-table__method {
  @apply shrink-0 text-gray-600 dark:text-gray-400;
}

.trace-table__route {
  @apply truncate font-semibold text-gray-900 dark:text-gray-100;
}

.trace-table__service {
  @apply truncate font-mono text-gray-600 dark:text-gray-400;
}

.trace-table__sources {
  @apply flex flex-wrap gap-1;
}

.trace-table__source {
  @apply px-1.5 py-0.5 rounded-[3px] text-2xs font-mono whitespace-nowrap;
  @apply text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-600;
}

.trace-table__spans,
.trace-table__age {
  @apply font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap;
}

.trace-table__errors {
  @apply justify-self-start px-1.5 py-0.5 rounded-[3px] text-2xs font-semibold whitespace-nowrap;
  @apply text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-500/[.12];
}

.trace-table__no-errors {
  @apply text-gray-500 dark:text-gray-400;
}

.trace-table__duration {
  @apply flex items-center gap-2;
}

.trace-table__bar {
  @apply flex-1 h-1.5 rounded-sm bg-gray-200 dark:bg-gray-700 overflow-hidden;
}

.trace-table__bar-fill {
  @apply block h-full bg-gray-500 dark:bg-gray-400;
}

.trace-table__bar-fill--error {
  @apply bg-red-600 dark:bg-red-400;
}

.trace-table__duration-value {
  @apply w-14 text-right font-mono font-semibold whitespace-nowrap;
}

// Phone (and the narrow column under 1024 px): two lines per trace — the
// route and its duration; then status, errors, services, source, spans, age.
@media (max-width: 1023px) {
  .trace-table__head {
    @apply hidden;
  }

  .trace-table__row {
    @apply flex flex-wrap gap-x-2 gap-y-1 py-2.5;
  }

  .trace-table__request {
    order: 1;
    flex: 1 1 60%;
  }

  .trace-table__duration {
    order: 2;
  }

  .trace-table__bar {
    @apply hidden;
  }

  .trace-table__status {
    order: 3;
  }

  .trace-table__errors,
  .trace-table__no-errors {
    order: 4;
  }

  .trace-table__no-errors {
    @apply hidden;
  }

  .trace-table__service {
    order: 5;
    max-width: 50%;
  }

  .trace-table__sources {
    order: 6;
  }

  .trace-table__spans {
    order: 7;
  }

  .trace-table__age {
    order: 8;
    @apply ml-auto;
  }
}
</style>
