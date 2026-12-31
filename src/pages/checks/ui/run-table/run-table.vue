<script lang="ts" setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { eventLink } from '@/shared/lib/event-link'
import { EventTypes } from '@/shared/types'
import { SectionCard } from '@/shared/ui'
import { badName, capital, numberName, numberOf, numberText, whenText } from '../../lib'
import type { Run } from '../../types'
import RunState from '../run-state/run-state.vue'

// All runs of a check, newest first, each with its card while there is one.
type Props = {
  runs: Run[]
  // All that are kept, also those that are not here.
  total: number
  // The event of the run picked on a chart.
  picked: string
  now: Date
}
const props = defineProps<Props>()
const emit = defineEmits<{ all: [] }>()

const SHORT = 10
const MOST_COLUMNS = 3
const isAll = defineModel<boolean>('open', { default: false })

const rows = computed(() => {
  if (isAll.value) return props.runs
  const first = props.runs.slice(0, SHORT)
  const other = props.runs.find((run) => run.event === props.picked)
  return other && !first.includes(other) ? [...first, other] : first
})
// The result says what failed; the time stands last.
const columns = computed(() => {
  const [last] = props.runs
  const names = last?.numbers.map((n) => n.name).filter((name) => name !== badName(last)) ?? []
  const hasTime = names.includes('seconds')
  const others = names.filter((name) => name !== 'seconds').slice(0, hasTime ? MOST_COLUMNS - 1 : MOST_COLUMNS)
  return hasTime ? [...others, 'seconds'] : others
})
const showAll = () => {
  isAll.value = true
  emit('all')
}
</script>

<template>
  <SectionCard
    title="Runs"
    :count="total"
    flush
  >
    <div class="run-table__scroll">
      <table class="run-table">
        <thead>
          <tr>
            <th scope="col">
              When
            </th>
            <th scope="col">
              Result
            </th>
            <th
              v-for="name in columns"
              :key="name"
              scope="col"
              class="run-table__number"
            >
              {{ numberName(name) }}
            </th>
            <th scope="col">
              Card
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="run in rows"
            :key="run.event"
            :class="{ 'run-table__row--picked': run.event === picked }"
            data-test="run-row"
          >
            <td>{{ capital(whenText(run.at, now)) }}</td>
            <td>
              <RunState :run="run" />
            </td>
            <td
              v-for="name in columns"
              :key="name"
              class="run-table__number"
            >
              {{ numberText(name, numberOf(run, name)) }}
            </td>
            <td>
              <RouterLink
                v-if="run.stored"
                class="run-table__link"
                :to="eventLink({ type: EventTypes.Plugin, uuid: run.event })"
                :aria-label="`Open the card of ${whenText(run.at, now)}`"
              >
                Open the card
              </RouterLink>
              <span
                v-else
                class="run-table__gone"
              >Card cleared</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      v-if="!isAll && total > SHORT"
      class="run-table__more"
    >
      <button
        type="button"
        class="run-table__link"
        data-test="runs-all"
        @click="showAll"
      >
        Show all {{ total }} runs
      </button>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.run-table__scroll {
  container: run-table / inline-size;
  overflow-x: auto;
}

.run-table {
  width: 100%;
  font-size: 13px;
  font-variant-numeric: tabular-nums;

  th {
    padding: 5px 14px;
    color: var(--text-3);
    font-size: 12px;
    font-weight: 500;
    text-align: left;
    white-space: nowrap;
  }

  td {
    height: 36px;
    padding: 4px 14px;
    border-top: 1px solid var(--edge);
    white-space: nowrap;
  }

  .run-table__number {
    text-align: right;
  }
}

.run-table__row--picked td {
  background: var(--chosen);
  color: var(--on-chosen);

  :deep(.run-state),
  .run-table__link,
  .run-table__gone {
    color: inherit;
  }
}

.run-table__link {
  color: var(--link);
  font-size: 13px;
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
    border-radius: 2px;
  }
}

.run-table__gone {
  color: var(--text-3);
}

.run-table__more {
  display: flex;
  justify-content: center;
  padding: 6px;
  border-top: 1px solid var(--edge);
}

// A narrow pane: the numbers are on the chart and on the tiles.
@container run-table (max-width: 520px) {
  .run-table .run-table__number {
    display: none;
  }

  .run-table :is(th, td) {
    padding-inline: 10px;
  }
}

@media (max-width: 639px) {
  .run-table td {
    height: 44px;
  }

  .run-table__link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
}
</style>
