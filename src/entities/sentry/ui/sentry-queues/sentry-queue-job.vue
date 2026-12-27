<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName } from '@/shared/types'
import { type Fact, FactLine, KeyValues, SectionCard } from '@/shared/ui'
import { formatClock } from '../../lib/crons'
import {
  attemptScale,
  attemptStatus,
  formatJobMs,
  jobStatus,
  localTimeZone,
  QUEUE_STATUS,
  queueWait,
  statusLine
} from '../../lib/queues'
import type { QueueJobDetail } from '../../types'
import CronStatusBadge from '../sentry-crons/cron-status-badge.vue'

// The page of one queue job (#6713, design #12459): a line of facts, its tries
// on one time scale with the pauses between them, each try's exception and
// trace. The header of the page has the name.
const props = defineProps<{ job: QueueJobDetail; now: number }>()

const j = computed(() => props.job)
const status = computed(() => jobStatus(j.value))
const meta = computed(() => QUEUE_STATUS[status.value])
const headline = computed(() => statusLine(j.value))
const facts = computed<Fact[]>(() => [
  { label: 'Tries', value: String(j.value.attempts) },
  {
    label: 'Failed',
    value: j.value.failed_attempts ? String(j.value.failed_attempts) : '',
    tone: 'err'
  },
  {
    label: 'Last one took',
    value: j.value.duration_ms === null ? '' : formatJobMs(j.value.duration_ms)
  },
  // From the tries: the job's own `latency_ms` is the last try's before 2.24.0.
  { label: 'Waited', value: j.value.attempt_list.map(queueWait).find(Boolean) ?? '' },
  { label: 'Queue', value: j.value.queue || 'default' },
  { label: 'Started', value: clock(j.value.started_at) }
])
const details = computed(() => [
  { label: 'Job', value: j.value.job },
  { label: 'Message ID', value: j.value.message_id },
  { label: 'Queue', value: j.value.queue || 'default' },
  { label: 'Connection', value: j.value.connection },
  { label: 'Project', value: j.value.project },
  { label: 'Payload', value: 'Sentry does not send it' }
])
const scale = computed(() => attemptScale(j.value.attempt_list))
const tz = localTimeZone()
const clock = (iso: string | null) => (iso ? formatClock(iso, tz, props.now, true) : '')

const attempts = computed(() =>
  j.value.attempt_list.map((a) => {
    const s = attemptStatus(a)
    return {
      a,
      status: s,
      meta: QUEUE_STATUS[s],
      when: clock(a.finished_at ?? a.started_at),
      duration: formatJobMs(a.duration_ms),
      waited: queueWait(a),
      gap: a.gap_ms === null ? '' : formatJobMs(a.gap_ms)
    }
  })
)
</script>

<template>
  <article class="queue-job">
    <FactLine
      class="queue-job__facts"
      :facts="facts"
    >
      <!-- The state in a sentence: «Failed after 3 attempts». -->
      <CronStatusBadge
        :status="status"
        :meta="{ ...meta, label: headline }"
        data-test="queue-headline"
      />
      <span data-test="queue-dispatched">sent by
        <RouterLink
          v-if="j.dispatched_by"
          :to="{ name: RouteName.SentryTraceDetail, params: { traceId: j.dispatched_by.trace_id } }"
          class="queue-job__link"
        >{{ j.dispatched_by.transaction_name || 'the request' }}</RouterLink>
        <template v-else>a trace that is not stored here</template>
      </span>
    </FactLine>

    <SectionCard
      title="From the queue to the end"
      flush
    >
      <template #actions>
        <span class="queue-job__faint">{{ tz }}</span>
      </template>

      <div
        v-if="scale.bars.length > 1"
        class="queue-job__scale"
        role="img"
        :aria-label="`${attempts.length} tries on a time scale, with the pauses between them`"
        data-test="queue-scale"
      >
        <span
          v-for="gap in scale.gaps"
          :key="gap.key"
          class="queue-job__gap"
          :style="{ left: `${gap.left}%`, width: `${gap.width}%` }"
          :title="`Pause of ${gap.label}`"
        ><span class="queue-job__label">{{ gap.label }}</span></span>
        <span
          v-for="bar in scale.bars"
          :key="bar.key"
          class="queue-job__bar"
          :class="{ 'queue-job__bar--err': bar.tone === 'err' }"
          :style="{ left: `${bar.left}%`, width: `${bar.width}%` }"
          :title="bar.title"
        />
      </div>

      <ol>
        <li
          v-for="r in attempts"
          :key="r.a.transaction_id || r.a.attempt"
          class="queue-job__try"
          data-test="queue-attempt"
        >
          <b>Try {{ r.a.attempt }}</b>
          <span><CronStatusBadge
            :status="r.status"
            :meta="r.meta"
          /></span>
          <div class="queue-job__what">
            <RouterLink
              v-for="e in r.a.errors"
              :key="e.id"
              :to="{ name: RouteName.SentryExceptionDetail, params: { id: e.id } }"
              class="queue-job__error"
              data-test="queue-error"
            >
              <b>{{ e.exception_type || 'Error' }}</b><template v-if="e.exception_value">: {{ e.exception_value }}</template>
            </RouterLink>
            <span
              v-if="r.a.failed && !r.a.errors.length"
              class="queue-job__faint"
            >No exception of this try was stored.</span>
            <span
              v-if="r.gap || r.waited"
              class="queue-job__faint"
            >
              <span
                v-if="r.gap"
                data-test="queue-pause"
              >after a pause of {{ r.gap }}</span>{{ r.gap && r.waited ? ', ' : '' }}{{ r.waited && `waited ${r.waited}` }}
            </span>
          </div>
          <span class="queue-job__when">{{ [r.when, r.duration].filter(Boolean).join(', ') }}</span>
          <RouterLink
            v-if="r.a.trace_id"
            :to="{ name: RouteName.SentryTraceDetail, params: { traceId: r.a.trace_id } }"
            class="queue-job__link"
            :aria-label="`Trace of try ${r.a.attempt}`"
          >
            Trace
          </RouterLink>
        </li>
      </ol>
    </SectionCard>

    <SectionCard title="Job">
      <KeyValues :rows="details" />
    </SectionCard>

    <p
      class="queue-job__faint"
      data-test="queue-retry-note"
    >
      Your queue worker runs the retries, Buggregator only shows them. A failed job looks the same
      whether the worker will try it again or has given up: Sentry does not say which.
    </p>
  </article>
</template>

<style lang="scss" scoped>
@use 'src/entities/sentry/ui/sentry-crons/job-page' as job;

.queue-job {
  @include job.page;
}

.queue-job__facts {
  align-items: center;
}

.queue-job__link {
  @include job.link;
}

.queue-job__faint {
  color: var(--text-2);
  font-size: 12.5px;
}

.queue-job__scale {
  position: relative;
  height: 52px;
  margin: 12px 14px;
}

.queue-job__bar,
.queue-job__gap {
  position: absolute;
  top: 0;
}

.queue-job__bar {
  min-width: 4px;
  height: 22px;
  border-radius: 3px;
  background: rgb(var(--blue-500));
}

.queue-job__bar--err {
  background: var(--err);
}

// A short pause has no room for its words: they are in the row of the try.
.queue-job__gap {
  height: 11px;
  border-bottom: 1px dashed var(--text-3);
  container: pause / inline-size;
}

@container pause (max-width: 47px) {
  .queue-job__label {
    display: none;
  }
}

.queue-job__label {
  position: absolute;
  top: 24px;
  left: 50%;
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
  transform: translateX(-50%);
}

.queue-job__try {
  display: grid;
  grid-template-columns: 52px 72px minmax(0, 1fr) auto auto;
  gap: 2px 12px;
  align-items: start;
  padding: 8px 14px;
  border-top: 1px solid var(--edge);

  &:first-child:last-child {
    border-top: 0;
  }
}

.queue-job__what {
  display: grid;
  min-width: 0;
  overflow-wrap: anywhere;
}

.queue-job__error {
  color: var(--err);

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 2px;
    outline: 2px solid var(--focus);
  }
}

.queue-job__when {
  @apply font-mono;

  color: var(--text-2);
  font-size: 12px;
  line-height: 20px;
}

@container (max-width: 700px) {
  .queue-job__try {
    grid-template-columns: auto auto minmax(0, 1fr) auto;
  }

  .queue-job__what {
    grid-row: 2;
    grid-column: 1 / -1;
  }

  .queue-job__when {
    text-align: right;
  }
}
</style>
