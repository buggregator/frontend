<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  causeOf, clientName, durationText, isGroupedByTime, modelAnswers, RunRow, RunTimeline, startedText, tellingCall, timelineLines, useMcpApi, useMcpLive, whoRan
} from '@/entities/mcp'
import { useOpened, usePicked, useShown } from '@/shared/lib/opened'
import { usePaneTitle } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, EventNote, SegmentedControl, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { ListPanes, OpenedState } from '@/shared/ui/list-panes'
import { PlainTag } from '@/shared/ui/plain-tag'
import { ARRIVALS, NO_FILTERS, useMcpCall, useMcpRuns } from '../../lib'
import McpFrame from '../mcp-frame.vue'
import McpState from '../mcp-state.vue'
import TimelineRowOpen from './timeline-row-open.vue'

// A run of the agent on one scale of time: its calls, and under each what
// happened inside the server (#15061, design #14620); between them the answers of
// the model that asked for them (#15199).
usePaneTitle('MCP timeline | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const route = useRoute()
const router = useRouter()
const api = useMcpApi()
const list = useMcpRuns(ref(NO_FILTERS), activeProjectKey, { calls: '0' })
const { state, runs } = list
const { pickedId, linkTo, close } = usePicked('run')
const firstId = ref('')
// The newest at the time the list came; those that come later do not take its place.
watch([state, runs], () => {
  firstId.value = state.value === 'ready' && runs.value.length ? firstId.value || runs.value[0].id : ''
})
const { isWide, shownId } = useShown(pickedId, () => firstId.value)
const open = useOpened(shownId, api.timeline)
const timeline = open.detail

// `?call=`: only that call and what was inside.
const zoomId = computed(() => {
  const { call } = route.query
  return typeof call === 'string' && timeline.value?.rows.some((row) => row.call_id === call) ? call : ''
})
const openRow = ref('')
watch(shownId, () => (openRow.value = ''))

// The call the words above the chart are about: the one on screen alone, the
// unfolded one, else the first failure with a known cause.
const callOfRow = computed(() => {
  const line = timelineLines(timeline.value?.rows ?? []).find((row) => row.id === openRow.value)
  return line?.kind === 'call' ? (line.call_id ?? '') : ''
})
const focusId = computed(() => zoomId.value || callOfRow.value || tellingCall(timeline.value?.rows ?? []))
const focus = useMcpCall(focusId)
const cause = computed(() => (timeline.value && focusId.value ? causeOf(timeline.value.rows, focusId.value) : null))
const pair = computed(() => {
  const call = focus.detail.value?.call
  if (!call || !cause.value || call.id !== focusId.value) return null
  const said = call.error?.text || call.answer_start
  return { name: call.name || call.method, got: call.content && said ? said : 'An error, its text is not kept', cause: cause.value.title }
})
// Of what is on screen: one call alone may have an exact tie.
const isGuess = computed(() => timelineLines(timeline.value?.rows ?? [], zoomId.value).some((row) => row.tie === 'time'))

const answers = computed(() => modelAnswers(timeline.value?.rows ?? []))
const chatTo = computed(() => {
  const chatId = timeline.value?.run.chat_id
  return chatId ? { name: RouteName.LlmChat, params: { chatId } } : null
})
const noModel = computed(() => {
  const { model, model_why_not: why, run } = timeline.value ?? {}
  if (model !== 'none' || !run) return null
  const reason = {
    off: 'The module genai, which reads them, is switched off on this server.',
    no_id: `${clientName(run.client)} does not say which answer of the model asked for a call. Claude Code does.`,
    not_seen: 'The agent talks to the model past Buggregator. Send these requests through it too, and they stand here between the calls.'
  }[why ?? 'off']
  return { reason: why ? reason : '', isHelped: why === 'not_seen' }
})

// From a call to the answer that asked for it, and back: to where the whole run is.
const openOther = async (row: string) => {
  if (zoomId.value) await router.replace({ query: { run: shownId.value } })
  openRow.value = row
  await nextTick()
  const button = [...document.querySelectorAll<HTMLElement>('[data-row]')].find((el) => el.dataset.row === row)
  button?.focus()
}

// The calls of a run may turn out to belong to a question: they move to its run,
// and this one goes. The page goes with them.
const lastSeen = { run: '', call: '' }
watch(timeline, (now) => {
  const call = now?.rows.find((row) => row.call_id)?.call_id
  if (now && call) Object.assign(lastSeen, { run: now.run.id, call })
})
watch(open.isDeleted, async (isGone) => {
  const gone = shownId.value
  if (!isGone || lastSeen.run !== gone) return
  const now = await api.call(lastSeen.call).then(({ call }) => call.run_id, () => '')
  if (shownId.value !== gone) return
  if (now && now !== gone) {
    if (pickedId.value) router.replace({ query: { run: now } })
    else firstId.value = now
  } else if (!pickedId.value) firstId.value = runs.value.find(({ id }) => id !== gone)?.id ?? ''
})

// What stands in the address while the scale is «one call».
const scale = computed({
  get: () => (zoomId.value ? 'call' : 'run'),
  set: (to: string) => {
    const call = to === 'call' ? focusId.value || timeline.value?.rows.find((row) => row.call_id)?.call_id : undefined
    router.replace({ query: { run: shownId.value, ...(call ? { call } : {}) } })
  }
})
const SCALES = [{ value: 'run', label: 'Whole run' }, { value: 'call', label: 'Only the call' }]
const hasScales = computed(() => !!zoomId.value || (timeline.value?.rows.filter((row) => row.kind === 'call').length ?? 0) > 1)
const callTo = (id: string) => ({ name: RouteName.McpCalls, query: { call: id } })

useMcpLive({
  call: (call, run) => {
    if (run) list.put(call, run)
    if (call.run_id === shownId.value) open.refresh()
    focus.put(call)
  },
  changed: () => {
    list.refresh()
    open.refresh()
    focus.refresh()
  },
  project: () => activeProjectKey.value
})
useMcpLive({ call: () => {}, changed: open.refresh, project: () => activeProjectKey.value, also: [...ARRIVALS, 'genai.stored'] })
</script>

<template>
  <McpFrame
    :current="RouteName.McpTimeline"
    heading="MCP timeline"
  >
    <div class="rules-page">
      <McpState
        :state="state"
        what="the MCP calls"
        :error="list.error.value"
        @retry="list.load"
      />
      <ListPanes
        v-if="state === 'ready' || state === 'loading'"
        row="data-run"
        :picked-id="pickedId"
        :shown-id="shownId"
        :is-wide="isWide"
        :is-loading="state === 'loading'"
        list-label="Runs of the agent"
        open-label="The open run"
        back-label="All runs"
        @close="close"
      >
        <template #list>
          <SkeletonLoader
            v-if="state === 'loading'"
            variant="card"
            :rows="5"
            aria-label="Loading the runs"
          />
          <template v-else>
            <header class="rules-page__ph">
              <h2>Runs of the agent</h2>
            </header>
            <div class="rules-page__scroll">
              <RunRow
                v-for="run in runs"
                :key="run.id"
                :run="run"
                :to="linkTo(run.id)"
                :selected="run.id === shownId"
              />
              <StatusPanel
                v-if="!runs.length"
                compact
                title="No runs here yet"
                text="They show up by themselves, the moment your agent calls a tool."
              />
              <AppButton
                v-if="list.hasMore.value"
                class="mcp-timeline__more"
                :busy="list.isLoadingMore.value"
                @click="list.loadMore"
              >
                {{ list.isLoadingMore.value ? 'Loading…' : 'Show older runs' }}
              </AppButton>
              <p
                v-if="list.error.value"
                class="mcp-timeline__error"
                role="alert"
              >
                {{ list.error.value }}
              </p>
            </div>
          </template>
        </template>

        <template #open>
          <article
            v-if="timeline"
            :key="timeline.run.id"
            class="mcp-timeline"
          >
            <header class="mcp-timeline__head">
              <h2 :title="timeline.run.title">
                {{ timeline.run.title }}
              </h2>
              <span>{{ whoRan(timeline.run) }} {{ timeline.run.client?.version }}</span>
              <span>{{ startedText(timeline.run.started_at) }}</span>
              <span>{{ durationText(timeline.total_ms) }}</span>
              <PlainTag
                v-if="isGroupedByTime(timeline.run)"
                title="Nothing in these calls says that they belong together: they came one soon after another. Two agents working at once may be mixed here."
              >
                grouped by time
              </PlainTag>
              <RouterLink
                v-if="chatTo"
                class="mcp-timeline__chat"
                :to="chatTo"
                data-test="mcp-timeline-chat"
              >
                Open the talk with the model
              </RouterLink>
            </header>

            <div
              v-if="pair"
              class="mcp-timeline__pair"
              data-test="mcp-pair"
            >
              <section>
                <h3>What the agent got from {{ pair.name }}</h3>
                <strong>{{ pair.got }}</strong>
              </section>
              <section>
                <h3>What happened inside</h3>
                <strong class="mcp-timeline__cause">{{ pair.cause }}</strong>
                <p v-if="cause?.tie === 'time'">
                  Looks related: it happened at the same moment.
                </p>
              </section>
            </div>
            <EventNote
              v-if="isGuess"
              tone="warn"
              icon="help"
              data-test="mcp-timeline-guess"
            >
              <b>What is dashed is a guess by time.</b>
              <p>
                No trace id came back from the server, so here is what Buggregator got while the call ran.
                With two calls at once the guess can be wrong.
              </p>
            </EventNote>

            <SegmentedControl
              v-if="hasScales"
              v-model="scale"
              class="mcp-timeline__scale"
              :options="SCALES"
              label="Scale"
              test-prefix="mcp-scale-"
            />
            <RunTimeline
              v-model:open-id="openRow"
              :timeline="timeline"
              :call-id="zoomId"
            >
              <template #open="{ line }">
                <TimelineRowOpen
                  :line="line"
                  :call="focus.detail.value?.call.id === line.call_id ? focus.detail.value : null"
                  :error="focus.error.value"
                  :is-deleted="focus.isDeleted.value"
                  :call-to="callTo(line.call_id ?? '')"
                  :answers="answers"
                  @retry="focus.load"
                  @open="openOther"
                />
              </template>
            </RunTimeline>
            <p
              v-if="noModel"
              class="mcp-timeline__dim"
              data-test="mcp-no-model"
            >
              Requests to the model are not on the line: here are the calls to MCP servers and what these servers sent to Buggregator.
              {{ noModel.reason }}
              <RouterLink
                v-if="noModel.isHelped"
                :to="{ name: RouteName.LlmCalls }"
              >
                How to send them
              </RouterLink>
            </p>
          </article>
          <OpenedState
            v-else
            what="run"
            :state="state === 'loading' ? 'loading' : open.state.value"
            :is-deleted="open.isDeleted.value"
            :error="open.error.value"
            @retry="open.load"
          />
        </template>
      </ListPanes>
    </div>
  </McpFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mcp-timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  container-type: inline-size;
}

.mcp-timeline__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  color: var(--text-3);
  font-size: 12.5px;

  h2 {
    color: var(--text);
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;

    // The question of a person may be a long one.
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
  }
}

.mcp-timeline__pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;

  @container (max-width: 560px) {
    grid-template-columns: minmax(0, 1fr);
  }

  section {
    padding: 10px 14px 12px;
    border: 1px solid var(--edge);
    border-radius: var(--card-r);
    background: var(--card);
  }

  h3 {
    color: var(--text-2);
    font-size: 12.5px;
    font-weight: 500;
  }

  strong {
    display: -webkit-box;
    margin-top: 2px;
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
  }

  p {
    margin-top: 4px;
    color: var(--text-3);
    font-size: 12.5px;
  }
}

.mcp-timeline__pair .mcp-timeline__cause {
  color: var(--err);
}

.mcp-timeline__dim {
  color: var(--text-3);
  font-size: 12.5px;
}

.mcp-timeline__chat,
.mcp-timeline__dim a {
  color: var(--link);

  @media (max-width: 767px) {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
  }

  &:hover {
    text-decoration: underline;
  }
}

.mcp-timeline__scale {
  align-self: flex-start;
}

.mcp-timeline__more {
  margin: 10px 14px;
}

.mcp-timeline__error {
  padding: 8px 14px;
  color: var(--err);
  font-size: 12.5px;
}
</style>
