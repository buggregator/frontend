<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'
import {
  describeSchedule,
  groupMonitors,
  historyStrip,
  lastRun,
  monitorStatus,
  nextRun
} from '../../lib/crons'
import { useRowLink } from '../../lib/use-row-link'
import type { CronMonitor } from '../../types'
import CronHistoryStrip from './cron-history-strip.vue'
import CronStatusBadge from './cron-status-badge.vue'

// Cron jobs in one table (#6617, design #12459): a row per job, problems
// first, the state a label. The job name is the row's link, so rows are
// reachable with Tab and open with Enter; a click on the row opens it too.
const props = defineProps<{ monitors: CronMonitor[]; now: number }>()

type CronRow = {
  m: CronMonitor
  to: RouteLocationRaw
  status: ReturnType<typeof monitorStatus>
  schedule: ReturnType<typeof describeSchedule>
  last: ReturnType<typeof lastRun>
  next: ReturnType<typeof nextRun>
  strip: ReturnType<typeof historyStrip>
  plan: string
  about: string
}

// What the state does not say itself; nothing for a run that just finished.
const aboutOf = (r: Pick<CronRow, 'status' | 'last' | 'next'>) => {
  if (r.last.bad) return r.last.note
  if (r.status === 'late') return `no check-in, ${r.next.text}`
  return r.status === 'ok' ? '' : r.last.note
}
const planOf = ({ words, expr }: CronRow['schedule']) => (words === 'Custom schedule' ? expr : words)

const facts = (m: CronMonitor) => ({
  m,
  to: { name: RouteName.SentryCronJob, params: { slug: m.slug }, query: { project: m.project } },
  status: monitorStatus(m, props.now),
  schedule: describeSchedule(m.schedule),
  last: lastRun(m, props.now),
  next: nextRun(m, props.now),
  strip: historyStrip(m, props.now)
})
const row = (m: CronMonitor): CronRow => {
  const r = facts(m)
  return { ...r, plan: planOf(r.schedule), about: aboutOf(r) }
}

const rows = computed(() => {
  const { attention, rest } = groupMonitors(props.monitors, props.now)
  return [...attention, ...rest].map(row)
})

const open = useRowLink()
</script>

<template>
  <div class="cron-table">
    <table class="cron-table__table">
      <caption class="sr-only">
        Cron jobs
      </caption>
      <thead>
        <tr>
          <th scope="col">
            Job
          </th>
          <th scope="col">
            Now
          </th>
          <th scope="col">
            Plan
          </th>
          <th scope="col">
            Last run
          </th>
          <th scope="col">
            Next
          </th>
          <th scope="col">
            Runs
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="r in rows"
          :key="`${r.m.project}/${r.m.slug}`"
          class="cron-table__row"
          data-test="cron-row"
          @click="open($event, r.to)"
          @auxclick="open($event, r.to)"
        >
          <td class="cron-table__job">
            <RouterLink
              :to="r.to"
              class="cron-table__name"
              :title="r.m.slug"
            >
              {{ r.m.slug }}
            </RouterLink>
            <span
              v-if="r.about"
              class="cron-table__why"
              :class="{
                'cron-table__why--warn': r.status === 'missed' || r.status === 'late',
                'cron-table__why--quiet': !r.last.bad && r.status !== 'late'
              }"
            >{{ r.about }}</span>
          </td>
          <td class="cron-table__now">
            <CronStatusBadge :status="r.status" />
          </td>
          <td
            class="cron-table__plan"
            :title="r.schedule.expr || undefined"
          >
            {{ r.plan }}
          </td>
          <td
            class="cron-table__last"
            :title="r.last.note"
          >
            {{ r.last.when }}
          </td>
          <td
            class="cron-table__next"
            :title="r.next.clock || undefined"
          >
            {{ r.next.text }}
          </td>
          <td class="cron-table__runs">
            <CronHistoryStrip
              :cells="r.strip.cells"
              :summary="r.strip.summary"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style lang="scss" scoped>
.cron-table {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
  container-type: inline-size;
}

.cron-table__table {
  width: 100%;
  font-size: 13px;
}

th,
td {
  padding: 7px 14px;
  text-align: left;
}

th {
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
}

td {
  border-top: 1px solid var(--edge);
}

.cron-table__row {
  cursor: pointer;

  &:hover {
    background: var(--field);
  }
}

.cron-table__job {
  width: 34%;
  max-width: 0;
}

.cron-table__name {
  @apply font-mono;

  display: block;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 3px;
    outline: 2px solid var(--focus);
    outline-offset: -1px;
  }
}

.cron-table__why {
  display: block;
  color: var(--err);
  font-size: 12.5px;
}

.cron-table__why--warn {
  color: var(--warn);
}

.cron-table__why--quiet {
  color: var(--text-2);
}

.cron-table__plan,
.cron-table__last,
.cron-table__next {
  color: var(--text-2);
}

.cron-table__last,
.cron-table__next,
.cron-table__now {
  white-space: nowrap;
}

// Narrow: a job is three lines, its name and state, the plan and the last
// run, the runs. The next one is on its page.
@container (max-width: 760px) {
  .cron-table__table,
  tbody {
    display: block;
  }

  thead,
  .cron-table__next {
    display: none;
  }

  .cron-table__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
    align-items: start;
    padding: 10px 12px;

    & + & {
      border-top: 1px solid var(--edge);
    }
  }

  td {
    padding: 0;
    border: 0;
  }

  .cron-table__job {
    width: auto;
    max-width: none;
  }

  // In line with the time under it, whatever its length.
  .cron-table__now {
    justify-self: end;
  }

  .cron-table__runs {
    grid-column: 1 / -1;
    overflow: hidden;
  }
}
</style>
