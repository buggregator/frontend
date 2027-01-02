<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted } from 'vue'
import { PageFrame, SetupGuide } from '@/widgets/ui'
import { numberText } from '@/shared/lib/formats/count-text'
import { REST_API_URL } from '@/shared/lib/io/constants'
import { useProfileStore } from '@/shared/stores'
import { KeyValues, SectionCard, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { useMetrics } from '../../lib'

useTitle('Server metrics | Buggregator')

const { token } = storeToRefs(useProfileStore())

const { state, metrics, error, stale, load } = useMetrics(() =>
  fetch(`${REST_API_URL}/api/metrics`, { headers: { 'X-Auth-Token': token.value } })
)
let refreshInterval: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  load()
  refreshInterval = setInterval(() => {
    if (state.value !== 'off') load()
  }, 5000)
})

onUnmounted(() => {
  if (refreshInterval) clearInterval(refreshInterval)
})

const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0)
const nameOf = (id: string) =>
  id
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

const tiles = computed(() => {
  if (!metrics.value) return []
  const { events, connections, http, webhooks } = metrics.value
  return [
    { label: 'HTTP requests', value: numberText(http.requests_total), note: 'since the start' },
    {
      label: 'Events received',
      value: numberText(sum(events.received)),
      note: events.errors ? `${numberText(events.errors)} could not be saved` : 'all were saved',
      bad: events.errors > 0
    },
    { label: 'Events kept', value: numberText(sum(events.stored)), note: 'in the database now' },
    { label: 'Open pages', value: numberText(connections.websocket), note: 'WebSocket' },
    { label: 'TCP connections', value: numberText(sum(connections.tcp)), note: 'open now' },
    {
      label: 'Webhooks sent',
      value: numberText(webhooks.sent),
      note: webhooks.failed ? `${numberText(webhooks.failed)} failed` : 'none failed',
      bad: webhooks.failed > 0
    }
  ]
})
const types = computed(() => {
  const { received = {}, stored = {} } = metrics.value?.events ?? {}
  return [...new Set([...Object.keys(received), ...Object.keys(stored)])]
    .map((id) => ({ id, received: received[id] ?? 0, stored: stored[id] ?? 0 }))
    .sort((x, y) => y.received - x.received)
})
</script>

<template>
  <PageFrame title="Server metrics">
    <SetupGuide
      v-if="state === 'off'"
      section-id="metrics-off"
      section-title="Metrics"
    />
    <div
      v-else
      class="server-metrics"
    >
      <SkeletonLoader
        v-if="state === 'loading'"
        variant="card"
        :rows="6"
        aria-label="Loading metrics"
      />

      <StatusPanel
        v-else-if="state === 'error' || !metrics"
        tone="error"
        title="Could not load metrics"
        :text="error"
        action-label="Try again"
        @action="load"
      />

      <template v-else>
        <p
          v-if="stale"
          class="server-metrics__stale"
          role="status"
        >
          Could not refresh ({{ error }}). These are the last numbers received.
        </p>

        <dl class="server-metrics__tiles">
          <div
            v-for="tile in tiles"
            :key="tile.label"
            class="server-metrics__tile"
          >
            <dt>{{ tile.label }}</dt>
            <dd class="server-metrics__value">
              {{ tile.value }}
            </dd>
            <dd
              class="server-metrics__note"
              :class="{ 'server-metrics__note--bad': tile.bad }"
            >
              {{ tile.note }}
            </dd>
          </div>
        </dl>

        <div class="server-metrics__columns">
          <SectionCard title="Events by type">
            <table
              v-if="types.length"
              class="server-metrics__table"
            >
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Received</th>
                  <th>Kept</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="type in types"
                  :key="type.id"
                >
                  <td>{{ nameOf(type.id) }}</td>
                  <td>{{ numberText(type.received) }}</td>
                  <td>{{ numberText(type.stored) }}</td>
                </tr>
              </tbody>
            </table>
            <p
              v-else
              class="server-metrics__none"
            >
              No events received yet.
            </p>
          </SectionCard>

          <SectionCard title="Open TCP connections">
            <KeyValues
              v-if="Object.keys(metrics.connections.tcp).length"
              :rows="Object.entries(metrics.connections.tcp).map(([id, value]) => ({ label: nameOf(id), value }))"
            />
            <p
              v-else
              class="server-metrics__none"
            >
              None: no Monolog or VarDumper client is connected now.
            </p>
          </SectionCard>
        </div>

        <p class="server-metrics__none">
          The numbers refresh every 5 seconds.
        </p>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
.server-metrics {
  display: grid;
  gap: 12px;
  max-width: 1432px;
  padding: 12px 16px;
  color: var(--text);
  container-type: inline-size;
  font-size: 13px;
}

.server-metrics__stale {
  color: var(--warn);
}

.server-metrics__tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
  gap: 8px;
}

.server-metrics__tile {
  padding: 10px 14px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);

  dt {
    color: var(--text-3);
    font-size: 12px;
  }
}

.server-metrics__value {
  font-size: 15px;
  font-weight: 600;
}

.server-metrics__note,
.server-metrics__none {
  color: var(--text-2);
  font-size: 12.5px;
}

.server-metrics__note--bad {
  color: var(--err);
}

.server-metrics__columns {
  display: grid;
  gap: 12px;
  align-items: start;
}

.server-metrics__table {
  width: 100%;

  th {
    padding: 4px 0;
    color: var(--text-3);
    font-size: 12px;
    font-weight: 500;
    text-align: left;
  }

  td {
    padding: 5px 0;
    border-top: 1px solid var(--edge);
  }

  th:not(:first-child),
  td:not(:first-child) {
    text-align: right;
  }

  td:not(:first-child) {
    @apply font-mono;

    font-size: 12px;
  }
}

@container (min-width: 800px) {
  .server-metrics__columns {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  }
}

@media (max-width: 700px) {
  .server-metrics {
    padding: 10px;
  }
}
</style>
