<script lang="ts" setup>
import { computed, ref } from 'vue'
import { daysBetween, formatDate, fromNow, toDate } from '@/shared/lib/formats/date-time'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { useRowKeys } from '@/shared/lib/use-row-keys'
import { RouteName } from '@/shared/types'
import { EventTag } from '@/shared/ui'
import { spansLabel, splitRequest, traceStatusTone } from '../../lib/trace-label'
import type { SentryTrace } from '../../types'

// The trace list (design #12459): one row per trace, read left to right: when,
// what was asked, where it went, how big, how slow, how much of it failed.
// A trace that went well has no label. The columns go by the width of the list.
// selectable (a preview beside the list): a click or Enter picks the row for the
// panel beside the list instead of opening the trace; the keys move the pick.
// Ctrl/⌘/Shift-click still opens the trace page.
const props = withDefaults(
  defineProps<{
    traces: SentryTrace[]
    selectable?: boolean
    selectedId?: string | null
  }>(),
  { selectable: false, selectedId: null }
)
const emit = defineEmits<{ select: [trace: SentryTrace] }>()

const list = ref<HTMLElement | undefined>()

// In the capture phase: RouterLink's own click handler runs first otherwise
// and navigates; it skips an event whose default is prevented.
const onRowClick = (e: MouseEvent, trace: SentryTrace) => {
  if (!props.selectable || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
    return
  e.preventDefault()
  emit('select', trace)
}

const pick = (trace?: SentryTrace) => {
  if (props.selectable && trace) emit('select', trace)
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
  pick(props.traces[next])
}
useRowKeys(list, '[data-test="trace-row"]', (row) =>
  pick(props.traces.find((t) => t.trace_id === row.dataset.traceId))
)

// The clock for today, the date before it for another day.
const timeOf = (ts: string) => {
  const isToday = daysBetween(toDate(ts), new Date()) === 0
  return formatDate(ts, isToday ? 'HH:mm:ss' : 'DD.MM HH:mm:ss')
}

const failedOf = (trace: SentryTrace) => {
  // Of its spans; error_count adds exceptions and error lines of the log.
  if (trace.failed_spans) return `${trace.failed_spans} failed`
  if (trace.error_count) return `${trace.error_count} ${trace.error_count === 1 ? 'error' : 'errors'}`
  return traceStatusTone(trace.status) === 'error' ? trace.status : ''
}

// The bars compare the traces on screen: the slowest fills the track.
const maxMs = computed(() => Math.max(1, ...props.traces.map((t) => t.duration_ms ?? 0)))

const rows = computed(() =>
  props.traces.map((trace) => {
    const request = splitRequest(trace.transaction_name || '')
    return {
      trace,
      to: { name: RouteName.SentryTraceDetail, params: { traceId: trace.trace_id } },
      failed: failedOf(trace),
      method: request.method,
      route: request.route || trace.trace_id.slice(0, 12),
      op: request.method || !trace.op || trace.op === 'http.server' ? '' : trace.op,
      services: (trace.services ?? []).join(', '),
      spans: spansLabel(trace.span_count ?? 0),
      duration: formatDuration(trace.duration_ms ?? 0, { unit: 'ms', style: 'compact' }),
      barPct: Math.max(2, Math.round(((trace.duration_ms ?? 0) / maxMs.value) * 100)),
      time: timeOf(trace.received_at),
      age: fromNow(trace.received_at)
    }
  })
)
</script>

<template>
  <div
    class="trace-table"
    data-test="trace-table"
  >
    <div
      class="trace-table__head"
      aria-hidden="true"
    >
      <span>Time</span>
      <span>Request</span>
      <span>Services</span>
      <span class="trace-table__num">Spans</span>
      <span>Duration</span>
    </div>

    <ul
      ref="list"
      @keydown="onListKeydown"
    >
      <li
        v-for="row in rows"
        :key="row.trace.trace_id"
        class="trace-table__item"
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
          <time
            class="trace-table__time"
            :datetime="row.trace.received_at"
            :title="row.age"
          >{{ row.time }}</time>

          <span
            class="trace-table__request"
            :title="row.trace.transaction_name || undefined"
          >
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

          <span
            class="trace-table__services"
            :title="row.services || undefined"
          >{{ row.services }}</span>

          <span class="trace-table__spans trace-table__num">{{ row.spans }}</span>

          <span class="trace-table__duration">
            <span
              class="trace-table__bar"
              aria-hidden="true"
            >
              <span
                class="trace-table__bar-fill"
                :style="{ width: `${row.barPct}%` }"
              />
            </span>
            <span class="trace-table__duration-value">{{ row.duration }}</span>
          </span>

          <span class="trace-table__state">
            <EventTag
              v-if="row.failed"
              class="trace-table__tag"
              tone="err"
              :title="row.failed"
              data-test="trace-row-failed"
            >{{ row.failed }}</EventTag>
          </span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.trace-table {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
  container-type: inline-size;
  font-size: 13px;
}

.trace-table__head,
.trace-table__row {
  display: grid;
  grid-template-columns: 112px minmax(0, 1.6fr) minmax(0, 1.3fr) 84px minmax(0, 1.5fr) 92px;
  gap: 0 16px;
  align-items: center;
  padding: 0 14px;
}

.trace-table__head {
  min-height: 34px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
}

.trace-table__item {
  border-top: 1px solid var(--edge);
}

.trace-table__row {
  min-height: 34px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.trace-table__row--selected,
.trace-table__row--selected:hover {
  background: var(--chosen);

  .trace-table__time {
    color: var(--text-2);
  }
}

.trace-table__time,
.trace-table__spans,
.trace-table__request,
.trace-table__duration-value {
  @apply font-mono;

  font-size: 12px;
  white-space: nowrap;
}

.trace-table__time {
  color: var(--text-3);
}

.trace-table__request {
  display: flex;
  gap: 7px;
  min-width: 0;
  overflow: hidden;
}

.trace-table__op,
.trace-table__method {
  flex: none;
  color: var(--link);
}

.trace-table__op {
  flex: 0 1 auto;
  max-width: 45%;
}

.trace-table__op,
.trace-table__route,
.trace-table__services {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trace-table__route {
  font-weight: 500;
}

.trace-table__services {
  color: var(--text-2);
}

.trace-table__num,
.trace-table__state {
  text-align: right;
}

.trace-table__state {
  min-width: 0;
}

.trace-table__tag {
  display: inline-block;
  vertical-align: middle;
}

.trace-table__duration {
  display: flex;
  gap: 12px;
  align-items: center;
}

.trace-table__bar {
  flex: 1;
}

.trace-table__bar-fill {
  display: block;
  height: 7px;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.trace-table__duration-value {
  min-width: 58px;
  font-weight: 500;
  text-align: right;
}

// Beside a preview: the numbers without the bars.
@container (max-width: 900px) {
  .trace-table__head,
  .trace-table__row {
    grid-template-columns: 104px minmax(0, 1.4fr) minmax(0, 1fr) 72px 92px;
    gap: 0 12px;
  }

  .trace-table__head > :nth-child(4),
  .trace-table__spans,
  .trace-table__bar {
    display: none;
  }

  .trace-table__head > :nth-child(5) {
    text-align: right;
  }

  .trace-table__duration {
    justify-content: flex-end;
  }
}

// Phone: three lines, what and how bad, where and how long, when and how big.
@container (max-width: 620px) {
  .trace-table__head {
    display: none;
  }

  .trace-table__item:first-child {
    border-top: 0;
  }

  .trace-table__row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 3px 10px;
    padding: 9px 12px;
  }

  .trace-table__request {
    order: 1;
  }

  .trace-table__state {
    order: 2;
  }

  .trace-table__services {
    order: 3;
  }

  .trace-table__duration {
    order: 4;
  }

  .trace-table__time {
    order: 5;
  }

  .trace-table__spans {
    display: block;
    order: 6;
    color: var(--text-3);
  }
}
</style>
