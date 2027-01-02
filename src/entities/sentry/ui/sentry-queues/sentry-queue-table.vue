<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { wordOf } from '@/shared/lib/formats/count-text'
import { RouteName } from '@/shared/types'
import { formatClock, formatRelative } from '../../lib/crons'
import { attemptsLabel, durationShare, formatJobMs, jobName, jobStatus, localTimeZone, QUEUE_STATUS } from '../../lib/queues'
import { useRowLink } from '../../lib/use-row-link'
import type { QueueJob } from '../../types'
import CronStatusBadge from '../sentry-crons/cron-status-badge.vue'

// The Queues tab (#6713): one row per job, newest last attempt first. The
// job name is the row's link (Tab, Enter); a click on the row opens it too.
const props = defineProps<{ jobs: QueueJob[]; now: number; averageMs?: number | null }>()

const open = useRowLink()
const tz = localTimeZone()

const rows = computed(() => {
  const max = Math.max(0, ...props.jobs.map((j) => j.duration_ms ?? 0))
  return props.jobs.map((j) => {
    const status = jobStatus(j)
    return {
      j,
      to: { name: RouteName.SentryQueueJob, params: { id: j.id } } as RouteLocationRaw,
      meta: QUEUE_STATUS[status],
      status,
      name: jobName(j.job),
      attempts: attemptsLabel(j),
      duration: formatJobMs(j.duration_ms),
      waited: formatJobMs(j.latency_ms),
      share: durationShare(j.duration_ms, max),
      finished: formatRelative(j.finished_at, props.now) || '—',
      clock: formatClock(j.finished_at, tz, props.now, true)
    }
  })
})
</script>

<template>
  <div class="queue-table">
    <table class="queue-table__table">
      <caption class="sr-only">
        Queue jobs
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
            Queue
          </th>
          <th
            scope="col"
            class="queue-table__num"
          >
            Tries
          </th>
          <th scope="col">
            Took
            <span
              v-if="averageMs != null"
              class="queue-table__average"
              data-test="queues-average"
            >average {{ formatJobMs(averageMs) }}</span>
          </th>
          <th
            scope="col"
            class="queue-table__num"
          >
            Waited
          </th>
          <th
            scope="col"
            class="queue-table__num"
          >
            Ended
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="r in rows"
          :key="r.j.id"
          class="queue-table__row"
          data-test="queue-row"
          @click="open($event, r.to)"
          @auxclick="open($event, r.to)"
        >
          <td class="queue-table__job">
            <RouterLink
              :to="r.to"
              class="queue-table__name"
              :title="r.j.job"
            >
              {{ r.name.short }}
            </RouterLink>
            <span
              v-if="r.name.ns"
              class="queue-table__ns"
            >{{ r.name.ns }}</span>
          </td>
          <td class="queue-table__status">
            <CronStatusBadge
              :status="r.status"
              :meta="r.meta"
            />
          </td>
          <td
            class="queue-table__queue"
            :title="[r.j.queue || 'default', r.j.connection && `connection ${r.j.connection}`].filter(Boolean).join(', ')"
          >
            {{ r.j.queue || 'default' }}
          </td>
          <td
            class="queue-table__num queue-table__tries"
            :class="{ 'queue-table__tries--many': r.j.attempts > 1 }"
            :title="r.attempts.note || undefined"
          >
            {{ r.attempts.text }}<span class="queue-table__word">{{ ` ${wordOf(r.j.attempts, 'try', 'tries')}` }}</span>
          </td>
          <td class="queue-table__took">
            <span class="queue-table__took-in">
              <span
                class="queue-table__track"
                aria-hidden="true"
              ><span
                class="queue-table__bar"
                :class="{ 'queue-table__bar--err': r.meta.tone === 'err' }"
                :style="{ width: `${r.share}%` }"
              /></span>
              <span class="queue-table__time">{{ r.duration }}</span>
            </span>
          </td>
          <td class="queue-table__num queue-table__waited">
            {{ r.waited }}
          </td>
          <td
            class="queue-table__num queue-table__finished"
            :title="r.clock || undefined"
          >
            {{ r.finished }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style lang="scss" scoped>
.queue-table {
  overflow: auto hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
  container-type: inline-size;
}

.queue-table__table {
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
  white-space: nowrap;
}

td {
  border-top: 1px solid var(--edge);
}

.queue-table__average {
  margin-left: 6px;
  font-weight: 400;
}

.queue-table__row {
  cursor: pointer;

  &:hover {
    background: var(--field);
  }
}

.queue-table__job {
  width: 30%;
  max-width: 0;
}

.queue-table__name,
.queue-table__ns {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.queue-table__name {
  @apply font-mono;

  font-weight: 600;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 3px;
    outline: 2px solid var(--focus);
    outline-offset: -1px;
  }
}

.queue-table__ns {
  color: var(--text-2);
  font-size: 12px;
}

.queue-table__num,
.queue-table__queue,
.queue-table__time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.queue-table__num {
  text-align: right;
}

// Its name may be of any length: the job has the first right to the width.
.queue-table__queue {
  overflow: hidden;
  max-width: 150px;
  text-overflow: ellipsis;
}

.queue-table__queue,
.queue-table__waited,
.queue-table__finished {
  color: var(--text-2);
}

.queue-table__tries--many {
  color: var(--warn);
  font-weight: 600;
}

.queue-table__word {
  display: none;
}

.queue-table__took {
  width: 24%;
}

.queue-table__took-in {
  display: flex;
  gap: 12px;
  align-items: center;
}

.queue-table__track {
  flex: 1;
}

.queue-table__bar {
  display: block;
  height: 7px;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.queue-table__bar--err {
  background: var(--err);
}

.queue-table__time {
  min-width: 64px;
  text-align: right;
}

// Narrow: two lines, what and how it went, where, how often, how long, when.
@container (max-width: 760px) {
  .queue-table__table,
  tbody {
    display: block;
  }

  thead,
  .queue-table__waited,
  .queue-table__track {
    display: none;
  }

  .queue-table__row {
    display: flex;
    flex-wrap: wrap;
    gap: 3px 12px;
    align-items: baseline;
    padding: 10px 12px;

    & + & {
      border-top: 1px solid var(--edge);
    }
  }

  td {
    padding: 0;
    border: 0;
  }

  .queue-table__job {
    flex: 1 1 70%;
    width: auto;
    max-width: none;
    min-width: 0;
  }

  .queue-table__queue {
    max-width: 45%;
  }

  .queue-table__took {
    width: auto;
  }

  .queue-table__time {
    min-width: 0;
  }

  .queue-table__word {
    display: inline;
  }

  .queue-table__finished {
    margin-left: auto;
  }
}
</style>
