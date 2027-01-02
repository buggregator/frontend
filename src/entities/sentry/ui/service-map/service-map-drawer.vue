<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue'
import { browserClock } from '@/shared/lib/formats/browser-time'
import { wordOf } from '@/shared/lib/formats/count-text'
import { RouteName } from '@/shared/types'
import { AppButton, EventTag, IconSvg } from '@/shared/ui'
import {
  callsText,
  formatMs,
  formatPercent,
  formatRpm,
  serviceCalls,
  ERROR_LINE,
  type MapSelection,
  type ServiceMapModel
} from '../../lib/service-map/service-map-model'
import { useSentryRequests } from '../../lib/use-sentry-requests'
import type { SentryServiceMapTrace } from '../../types'

// Beside the map (design #12459): a service with who calls it and what it
// calls, or a line with its numbers and the traces through it.

type Props = { model: ServiceMapModel; selection: NonNullable<MapSelection> }

const props = defineProps<Props>()
const emit = defineEmits<{ close: []; select: [sel: MapSelection] }>()

const node = computed(() =>
  props.selection.kind === 'node' ? props.model.nodes.find((n) => n.id === props.selection.id) ?? null : null
)
const edge = computed(() =>
  props.selection.kind === 'edge' ? props.model.edges.find((e) => e.id === props.selection.id) ?? null : null
)
const sides = computed(() => {
  if (!node.value) return []
  const { uses, used } = serviceCalls(props.model, node.value.id)
  return [
    { title: 'Called by', rows: used },
    { title: 'Calls', rows: uses }
  ].filter((side) => side.rows.length)
})
const fromClients = computed(() =>
  node.value ? serviceCalls(props.model, node.value.id).entryCount : 0
)

// The pressed row leaves with the service: the focus goes to the new title.
const title = ref<HTMLElement>()
const openLine = async (id: string) => {
  emit('select', { kind: 'edge', id })
  await nextTick()
  title.value?.focus()
}

// A line's traces: the first 20 come with the map, the rest on demand.
const { getServiceMapEdge } = useSentryRequests()
const traces = ref<SentryServiceMapTrace[]>([])
const total = ref(0)
const exhausted = ref(false)
const loadingMore = ref(false)
const moreError = ref<string | null>(null)
const PAGE = 50
// Keyed by the line's id: the map refreshes every few seconds with new edge
// objects, and pages loaded with «Show more» must stay.
watch(
  () => edge.value?.id,
  () => {
    const e = edge.value
    traces.value = e ? [...e.traces] : []
    total.value = e?.traceCount ?? 0
    exhausted.value = false
    loadingMore.value = false
    moreError.value = null
  },
  { immediate: true }
)
const hasMore = computed(() => !exhausted.value && traces.value.length < total.value)
const loadMore = async () => {
  const e = edge.value
  if (!e) return
  loadingMore.value = true
  moreError.value = null
  try {
    const res = await getServiceMapEdge({
      source: e.source,
      target: e.target,
      op_type: e.opType,
      limit: String(PAGE),
      offset: String(traces.value.length)
    })
    // Another line was picked meanwhile: this reply is not for it.
    if (edge.value?.id !== e.id) return
    // New traces shift the offsets: skip the ones already listed.
    const seen = new Set(traces.value.map((t) => t.trace_id))
    traces.value = [...traces.value, ...res.traces.filter((t) => !seen.has(t.trace_id))]
    total.value = res.total
    if (res.traces.length < PAGE) exhausted.value = true
  } catch (err) {
    if (edge.value?.id === e.id) moreError.value = err instanceof Error ? err.message : String(err)
  } finally {
    if (edge.value?.id === e.id) loadingMore.value = false
  }
}

const time = (ts: string) => browserClock(ts) || ts
const isErr = (rate: number) => rate >= ERROR_LINE
// «, 12 a minute»; nothing for a handful of calls over a long period.
const rateText = (count: number) => {
  const rpm = count / (props.model.periodSeconds / 60)
  return rpm >= 0.1 ? `, ${formatRpm(rpm)} a minute` : ''
}
</script>

<template>
  <aside
    class="svc-drawer"
    :aria-label="node ? `Service ${node.label}` : 'Line'"
    data-test="svc-drawer"
  >
    <header class="svc-drawer__head">
      <h3
        ref="title"
        class="svc-drawer__title"
        tabindex="-1"
      >
        <template v-if="node">
          {{ node.label }}
        </template>
        <template v-else-if="edge">
          {{ edge.source }} <IconSvg
            name="arrow-right"
            size="xs"
          /><span class="sr-only">to</span> {{ edge.target }}{{ edge.kind && `, ${edge.kind}` }}
        </template>
      </h3>
      <EventTag v-if="node?.external">
        {{ node.kind === 'database' ? 'database' : 'outside' }}
      </EventTag>
      <RouterLink
        v-else-if="node"
        class="svc-drawer__link"
        :to="{ query: { service: node.id } }"
        data-test="svc-drawer-traces"
      >
        Its traces
      </RouterLink>
      <AppButton
        icon="times"
        icon-only
        variant="quiet"
        label="Close the panel"
        @click="emit('close')"
      />
    </header>

    <template v-if="node">
      <p class="svc-drawer__facts">
        <span><b>{{ node.inCount.toLocaleString('en') }}</b> {{ wordOf(node.inCount, 'call') }}{{ rateText(node.inCount) }}</span>
        <span :class="{ 'svc-drawer__err': isErr(node.errorRate) }"><b>{{ formatPercent(node.errorRate) }}</b> fail</span>
        <span v-if="node.p95 !== null">p95 <b>{{ formatMs(node.p95) }}</b></span>
      </p>
      <p
        v-if="node.external"
        class="svc-drawer__note"
      >
        It sends no traces of its own: known only from the calls to it.
      </p>
      <p
        v-if="fromClients"
        class="svc-drawer__note"
      >
        {{ callsText(fromClients) }} {{ fromClients === 1 ? 'comes' : 'come' }} from outside.
      </p>

      <template
        v-for="side in sides"
        :key="side.title"
      >
        <h4 class="svc-drawer__heading">
          {{ side.title }}
        </h4>
        <button
          v-for="r in side.rows"
          :key="r.edgeId"
          type="button"
          class="svc-drawer__row"
          @click="openLine(r.edgeId)"
        >
          <span class="svc-drawer__name">{{ r.service }}{{ r.kind && `, ${r.kind}` }}</span>
          <span class="svc-drawer__quiet">{{ r.count.toLocaleString('en') }}×</span>
          <span :class="isErr(r.errorRate) ? 'svc-drawer__err' : 'svc-drawer__quiet'">{{
            isErr(r.errorRate) ? `${formatPercent(r.errorRate)} fail, ` : ''
          }}p95 {{ formatMs(r.p95) }}</span>
        </button>
      </template>
    </template>

    <template v-else-if="edge">
      <p class="svc-drawer__facts">
        <span><b>{{ edge.count.toLocaleString('en') }}</b> {{ wordOf(edge.count, 'call') }}{{ rateText(edge.count) }}, {{ formatPercent(edge.share) }} of {{ edge.source }}</span>
        <span :class="{ 'svc-drawer__err': edge.isErr }"><b>{{ edge.errors.toLocaleString('en') }}</b> failed, {{ formatPercent(edge.errorRate) }}</span>
        <span>p95 <b>{{ formatMs(edge.p95) }}</b></span>
      </p>

      <h4 class="svc-drawer__heading">
        Traces through this line, errors first
      </h4>
      <ul class="svc-drawer__traces">
        <li
          v-for="t in traces"
          :key="t.trace_id"
        >
          <RouterLink
            class="svc-drawer__row svc-drawer__trace"
            :to="{ name: RouteName.SentryTraceDetail, params: { traceId: t.trace_id } }"
          >
            <span
              class="svc-drawer__name"
              :class="{ 'svc-drawer__err': t.is_error }"
            >{{ t.trace_id.slice(0, 12) }}<span
              v-if="t.is_error"
              class="sr-only"
            >{{ ' failed' }}</span></span>
            <span class="svc-drawer__quiet">{{ time(t.start_ts) }}</span>
            <span class="svc-drawer__quiet">{{ formatMs(t.duration_ms) }}</span>
          </RouterLink>
        </li>
      </ul>
      <p
        v-if="moreError"
        class="svc-drawer__note svc-drawer__err"
        role="alert"
      >
        Could not load more: {{ moreError }}
      </p>
      <AppButton
        v-if="hasMore"
        class="svc-drawer__more"
        :disabled="loadingMore"
        data-test="svc-drawer-more"
        @click="loadMore"
      >
        {{ loadingMore ? 'Loading…' : `Show more (${total - traces.length} left)` }}
      </AppButton>
    </template>
  </aside>
</template>

<style lang="scss" scoped>
.svc-drawer {
  min-width: 0;
  max-height: max(360px, calc(100vh - 340px));
  padding-bottom: 8px;
  overflow: hidden auto;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
}

.svc-drawer__head {
  position: sticky;
  z-index: 1;
  top: 0;
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 40px;
  padding: 6px 8px 6px 14px;
  background: var(--card);
}

.svc-drawer__title {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  overflow-wrap: anywhere;

  svg {
    display: inline;
  }
}

.svc-drawer__title:focus-visible {
  border-radius: 4px;
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.svc-drawer__link {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.svc-drawer__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  padding: 0 14px 6px;
  color: var(--text-2);

  b {
    color: var(--text);
    font-weight: 600;
  }
}

.svc-drawer__note {
  padding: 0 14px 6px;
  color: var(--text-3);
}

.svc-drawer__heading {
  padding: 8px 14px 4px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
}

.svc-drawer__row {
  @apply font-mono;

  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 12px;
  width: 100%;
  padding: 5px 14px;
  font-size: 12px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.svc-drawer__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.svc-drawer__quiet {
  color: var(--text-3);
}

.svc-drawer__err,
.svc-drawer__err b {
  color: var(--err);
}

.svc-drawer__more {
  margin: 8px 14px;
}

@media (max-width: 700px) {
  .svc-drawer__row {
    padding-block: 10px;
  }
}
</style>
