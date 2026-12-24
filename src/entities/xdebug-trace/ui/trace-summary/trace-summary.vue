<script lang="ts" setup>
import { computed } from 'vue'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import { EditorLink, SectionCard } from '@/shared/ui'
import { formatMemoryDelta, formatSeconds } from '../../lib/trace-format'
import { shortPath } from '../../lib/trace-path'
import type { XdebugTraceSummary } from '../../types'

type Props = {
  summary: XdebugTraceSummary
}

const props = defineProps<Props>()

const { buildLink } = useIdeLink()
// A bar is the own time of a function beside the biggest.
const most = computed(() => Math.max(0, ...props.summary.top.map((stat) => stat.self)))
</script>

<template>
  <div class="trace-summary">
    <SectionCard
      title="Functions by own time"
      flush
    >
      <div class="trace-summary__scroll">
        <table class="trace-summary__table">
          <thead>
            <tr>
              <th scope="col">
                Function
              </th>
              <th
                scope="col"
                class="trace-summary__num"
              >
                Calls
              </th>
              <th
                scope="col"
                class="trace-summary__num"
              >
                Own time
              </th>
              <td class="trace-summary__bars" />
              <th
                scope="col"
                class="trace-summary__num"
              >
                With children
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="stat in summary.top"
              :key="stat.func"
            >
              <td
                class="trace-summary__func"
                :class="{ 'trace-summary__func--internal': !stat.user }"
              >
                {{ stat.func }}
              </td>
              <td class="trace-summary__num">
                {{ stat.count.toLocaleString('en-US') }}
              </td>
              <td
                class="trace-summary__num trace-summary__num--main"
                :class="{ 'trace-summary__num--most': stat.self === most }"
              >
                {{ formatSeconds(stat.self) }}
              </td>
              <td class="trace-summary__bars">
                <span
                  v-if="stat.self > 0"
                  class="trace-summary__bar"
                  :class="{ 'trace-summary__bar--most': stat.self === most }"
                  :style="{ width: `max(2px, ${(stat.self / most) * 100}%)` }"
                />
              </td>
              <td class="trace-summary__num">
                {{ formatSeconds(stat.incl) }}
              </td>
            </tr>
            <tr v-if="!summary.top.length">
              <td
                colspan="5"
                class="trace-summary__empty"
              >
                No calls recorded.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </SectionCard>

    <SectionCard
      title="Slowest calls"
      flush
    >
      <div class="trace-summary__scroll">
        <table class="trace-summary__table">
          <thead>
            <tr>
              <th scope="col">
                Function
              </th>
              <th scope="col">
                File
              </th>
              <th
                scope="col"
                class="trace-summary__num"
              >
                With children
              </th>
              <th
                scope="col"
                class="trace-summary__num"
              >
                Own time
              </th>
              <th
                scope="col"
                class="trace-summary__num"
              >
                Memory
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="call in summary.slowest"
              :key="call.offset"
            >
              <td class="trace-summary__func">
                {{ call.func }}
              </td>
              <td class="trace-summary__file">
                <EditorLink
                  v-if="buildLink(call.file, call.line)"
                  :href="buildLink(call.file, call.line) as string"
                  :title="`${call.file}:${call.line}`"
                >{{ shortPath(call.file) }}:{{ call.line }}</EditorLink>
                <span
                  v-else
                  :title="`${call.file}:${call.line}`"
                >{{ shortPath(call.file) }}:{{ call.line }}</span>
              </td>
              <td class="trace-summary__num trace-summary__num--main">
                {{ formatSeconds(call.incl) }}
              </td>
              <td class="trace-summary__num">
                {{ formatSeconds(call.self) }}
              </td>
              <td class="trace-summary__num">
                {{ formatMemoryDelta(call.memory) }}
              </td>
            </tr>
            <tr v-if="!summary.slowest.length">
              <td
                colspan="5"
                class="trace-summary__empty"
              >
                No calls recorded.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </SectionCard>
  </div>
</template>

<style lang="scss" scoped>
.trace-summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  container: trace-summary / inline-size;
}

.trace-summary__scroll {
  overflow-x: auto;
}

.trace-summary__table {
  width: 100%;
  font-size: 12px;

  th {
    height: 32px;
    padding: 0 14px;
    color: var(--text-3);
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }

  td {
    padding: 5px 14px;
  }

  tbody tr {
    border-top: 1px solid var(--edge);

    &:hover {
      background: var(--field);
    }
  }
}

.trace-summary__func {
  @apply font-mono;

  min-width: 14rem;
  color: var(--text);
  font-weight: 500;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}

.trace-summary__func--internal {
  color: var(--text-2);
  font-weight: 400;
}

.trace-summary__file {
  @apply font-mono;

  color: var(--text-3);
  white-space: nowrap;

  a {
    color: var(--link);

    &:hover {
      text-decoration: underline;
    }
  }
}

.trace-summary__table .trace-summary__num {
  text-align: right;
  white-space: nowrap;
}

.trace-summary__table td.trace-summary__num {
  @apply font-mono;

  color: var(--text-2);
}

.trace-summary__table td.trace-summary__num--main {
  color: var(--text);
}

.trace-summary__table td.trace-summary__num--most {
  color: var(--accent-text);
}

.trace-summary__bars {
  width: 24%;
  min-width: 100px;
}

.trace-summary__bar {
  display: block;
  height: 6px;
  border-radius: 3px;
  background: rgb(var(--blue-500));
}

.trace-summary__bar--most {
  background: var(--accent);
}

.trace-summary__empty {
  color: var(--text-2);
}

@container trace-summary (max-width: 700px) {
  .trace-summary__table .trace-summary__bars {
    display: none;
  }

  .trace-summary__table th,
  .trace-summary__table td {
    padding-inline: 10px;
  }
}
</style>
