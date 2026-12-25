<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { RouteName } from '@/shared/types'
import {
  CodeSnippet,
  EventNote,
  type Fact,
  FactLine,
  SectionCard,
  StatusPanel
} from '@/shared/ui'
import {
  checkInNote,
  CRON_STATUS,
  describeSchedule,
  durationBars,
  explainMonitor,
  formatClock,
  knownTimeZone,
  monitorStatus,
  nextRun,
  runStats,
  runStatus
} from '../../lib/crons'
import type { CronCheckIn, CronMonitor } from '../../types'
import CronStatusBadge from './cron-status-badge.vue'

// The page of one cron job (#6617, design #12459): a line of facts, what is
// wrong in words, run durations, every check-in with its reason and trace.
// The header of the page has the name.
const props = defineProps<{
  monitor: CronMonitor
  checkins: CronCheckIn[]
  now: number
  hasOlder?: boolean
  loadingOlder?: boolean
}>()

const emit = defineEmits<{ loadOlder: [] }>()

// «8.4 s», «4 min 12 s»; «—» without a duration.
const duration = (ms: number | null) => (ms === null || ms < 0 ? '—' : formatDuration(ms, { unit: 'ms', style: 'compact' }))

// The ping URL query, written as it must be sent (encoded, like the setup guide).
const scheduleExample = `?schedule=${encodeURIComponent('*/5 * * * *')}&margin=1&max_runtime=30`

const m = computed(() => props.monitor)
const tz = computed(() => knownTimeZone(m.value.timezone))
const status = computed(() => monitorStatus(m.value, props.now))
const schedule = computed(() => describeSchedule(m.value.schedule))
const explain = computed(() => explainMonitor(m.value, props.now))
const stats = computed(() => runStats(props.checkins))
const next = computed(() => nextRun(m.value, props.now))
const bars = computed(() => durationBars(props.checkins, m.value, props.now))
const environment = computed(() => props.checkins.find((c) => c.environment)?.environment ?? '')
const isPing = computed(() => m.value.source === 'ping')

const pingBase = computed(() => {
  const project = m.value.project && m.value.project !== 'default' ? `?project=${encodeURIComponent(m.value.project)}` : ''
  const base = `${window.location.origin}/ping/${encodeURIComponent(m.value.slug)}`
  return { ok: `${base}${project}`, start: `${base}/start${project}`, fail: `${base}/fail${project}` }
})
const pingCommands = computed(() =>
  [
    `curl -fsS "${pingBase.value.start}"   # started`,
    `curl -fsS "${pingBase.value.ok}"   # finished`,
    `curl -fsS "${pingBase.value.fail}"   # failed`
  ].join('\n')
)

const facts = computed<Fact[]>(() => [
  // Whole here: the header cuts a long one.
  { label: 'Job', value: m.value.slug },
  {
    label: 'OK',
    value: stats.value.total ? `${stats.value.ok} of ${stats.value.total}` : '',
    hint: `Of the last ${props.checkins.length} check-ins`
  },
  { label: 'Usually', value: stats.value.median === null ? '' : duration(stats.value.median) },
  { label: 'Slowest', value: stats.value.slowest === null ? '' : duration(stats.value.slowest) },
  { label: 'Plan', value: schedule.value.words, hint: `${schedule.value.expr} ${tz.value}`.trim() },
  { label: 'Next', value: next.value.text, hint: next.value.clock },
  { label: 'Grace', value: `${m.value.checkin_margin} min`, hint: 'Later than this is a miss' },
  { label: 'At most', value: `${m.value.max_runtime} min`, hint: 'Longer than this is a timeout' },
  { label: 'Environment', value: environment.value },
  { label: 'From', value: isPing.value ? 'ping URL' : 'Sentry SDK' }
])
const NOTE_TONES = { err: 'err', miss: 'warn' } as const
const noteTone = computed(
  () => NOTE_TONES[explain.value?.tone as keyof typeof NOTE_TONES] ?? 'info'
)

const rows = computed(() =>
  props.checkins.map((c) => {
    const s = runStatus(c.status)
    return {
      c,
      status: s,
      bad: CRON_STATUS[s].tone === 'err',
      // A row the server wrote is a slot, not a start.
      when: formatClock(c.server_made ? (c.expected_at ?? c.started_at) : c.started_at, tz.value, props.now, !c.server_made),
      duration: c.server_made || c.status === 'in_progress' ? '—' : duration(c.duration_ms),
      note: checkInNote(c, m.value, props.now),
      output: c.status !== 'error' || c.body.trim().split(/\r?\n/).length > 1 ? c.body.trim() : ''
    }
  })
)
</script>

<template>
  <article class="cron-job">
    <FactLine
      class="cron-job__facts"
      :facts="facts"
    >
      <CronStatusBadge :status="status" />
      <span v-if="schedule.expr"><code>{{ schedule.expr }}</code>, {{ tz }}</span>
    </FactLine>

    <EventNote
      v-if="explain"
      :tone="noteTone"
      data-test="cron-explain"
    >
      <b>{{ explain.title }}</b> {{ explain.text }}
    </EventNote>

    <SectionCard
      v-if="bars.length"
      :title="`Last ${bars.length} runs`"
    >
      <template #actions>
        <span class="cron-job__faint cron-job__legend">height: how long it ran, empty box: no run</span>
      </template>
      <div
        class="cron-job__bars"
        role="img"
        :aria-label="`Durations of the last ${bars.length} runs`"
      >
        <span
          v-for="bar in bars"
          :key="bar.key"
          class="cron-job__bar"
          :class="[`cron-job__bar--${bar.tone}`, { 'cron-job__bar--hollow': bar.height === null }]"
          :style="bar.height === null ? undefined : { height: `${bar.height}%` }"
          :title="bar.title"
        />
      </div>
    </SectionCard>

    <SectionCard
      title="Check-ins"
      flush
    >
      <template #actions>
        <span class="cron-job__faint">{{ tz }}</span>
      </template>
      <StatusPanel
        v-if="!rows.length"
        compact
        title="No check-ins yet"
        data-test="cron-no-checkins"
      />
      <ul v-else>
        <li
          v-for="r in rows"
          :key="r.c.id"
          class="cron-job__checkin"
          data-test="cron-checkin"
        >
          <span class="cron-job__mono cron-job__faint">{{ r.when }}</span>
          <span><CronStatusBadge :status="r.status" /></span>
          <span class="cron-job__mono">{{ r.duration }}</span>
          <div class="cron-job__note">
            <span :class="r.bad ? 'cron-job__why' : 'cron-job__faint'">{{ r.note }}</span>
            <details
              v-if="r.output"
              class="cron-job__output"
            >
              <summary>Output</summary>
              <CodeSnippet
                class="cron-job__output-code"
                :code="r.output"
              />
            </details>
          </div>
          <RouterLink
            v-if="r.c.trace_id"
            :to="{ name: RouteName.SentryTraceDetail, params: { traceId: r.c.trace_id } }"
            class="cron-job__link"
          >
            Trace
          </RouterLink>
        </li>
      </ul>
      <button
        v-if="hasOlder"
        type="button"
        class="cron-job__link cron-job__more"
        :disabled="loadingOlder"
        @click="emit('loadOlder')"
      >
        {{ loadingOlder ? 'Loading…' : 'Show older check-ins' }}
      </button>
    </SectionCard>

    <p
      v-if="!schedule.expr"
      class="cron-job__faint"
      data-test="cron-no-schedule"
    >
      No plan sent: runs are kept, but none is ever called missed.
      <template v-if="isPing">
        Add one to the ping URL, e.g. <code>{{ scheduleExample }}</code>.
      </template>
      <template v-else>
        Send a monitor config with the check-in (schedule, check-in margin, max runtime).
      </template>
    </p>

    <SectionCard
      v-if="isPing"
      title="Ping URLs of this job"
    >
      <CodeSnippet
        language="bash"
        :code="pingCommands"
        data-test="cron-ping-urls"
      />
    </SectionCard>
  </article>
</template>

<style lang="scss" scoped>
@use 'src/entities/sentry/ui/sentry-crons/job-page' as job;

.cron-job {
  @include job.page;
}

.cron-job__facts {
  align-items: center;
}

.cron-job__faint {
  color: var(--text-2);
  font-size: 12.5px;
}

.cron-job__mono,
.cron-job code {
  @apply font-mono;

  font-size: 12px;
  font-variant-ligatures: none;
}

.cron-job__link {
  @include job.link;
}

.cron-job__bars {
  display: flex;
  gap: 4px;
  align-items: flex-end;
  height: 72px;
}

.cron-job__bar {
  flex: 1;
  max-width: 28px;
  min-height: 3px;
  border-radius: 3px;
  background: rgb(var(--blue-500));
}

.cron-job__bar--err {
  background: var(--err);
}

.cron-job__bar--run {
  opacity: 0.5;
}

.cron-job__bar--hollow {
  height: 40%;
  border: 1.5px dashed var(--text-3);
  background: none;
}

.cron-job__bar--miss.cron-job__bar--hollow {
  border: 1.5px solid var(--warn);
}

.cron-job__checkin {
  display: grid;
  grid-template-columns: 150px 92px 72px minmax(0, 1fr) auto;
  gap: 2px 12px;
  align-items: start;
  padding: 7px 14px;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

.cron-job__note {
  min-width: 0;
  overflow-wrap: anywhere;
}

.cron-job__why {
  color: var(--err);
}

.cron-job__output {
  margin-top: 4px;

  summary {
    @include job.link;

    cursor: pointer;
  }
}

.cron-job__output-code {
  max-height: 260px;
  margin-top: 6px;
  overflow: auto;

  // Long lines wrap: the snippet's own <pre> keeps them on one line.
  :deep(pre),
  :deep(code) {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.cron-job__more {
  display: block;
  padding: 9px 14px;
}

@container (max-width: 700px) {
  .cron-job__legend {
    display: none;
  }

  .cron-job__checkin {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }

  .cron-job__note {
    grid-row: 2;
    grid-column: 1 / 3;
  }

  .cron-job__checkin .cron-job__link {
    grid-row: 2;
    grid-column: 3;
    text-align: right;
  }
}
</style>
