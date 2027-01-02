<script lang="ts" setup>
import { createReusableTemplate, useDebounceFn, useIntervalFn, useNow, useTitle } from '@vueuse/core'
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PageFrame, SetupGuide, SetupHelpButton } from '@/widgets/ui'
import {
  breakpointRows,
  closedReasonText,
  gutterMarks,
  closedTitle,
  isLive,
  isNormalEnd,
  sessionTitle,
  splitPath,
  useXdebugBreakpoints,
  useXdebugControl,
  useXdebugDebugger,
  useXdebugRequests,
  useXdebugSessions,
  onXdebugMessage,
  onXdebugReconnect,
  XdebugAgentTimeline,
  XdebugBreakpointAdd,
  XdebugBreakpoints,
  XdebugCallStack,
  XdebugCodeView,
  XdebugControlBar,
  XdebugPanel,
  XdebugSessionRow,
  XdebugVarTree,
  XdebugWatches
} from '@/entities/xdebug'
import { plainCountOf, wordOf } from '@/shared/lib/formats/count-text'
import { AppButton, SelectField, SkeletonLoader, StatusPanel, Tabs, IconSvg } from '@/shared/ui'
import { XdebugSettingsButton } from '../xdebug-settings-button'
import { XdebugWaiting } from '../xdebug-waiting'

useTitle('Xdebug | Buggregator')

const api = useXdebugRequests()
const list = useXdebugSessions(api)
const { config, sessions } = list

const route = useRoute()
const router = useRouter()

// The selected session lives in the URL (?session=3), so a reload keeps it.
const selectedId = computed(() => {
  const wanted = String(route.query.session ?? '')
  if (sessions.value.some((s) => s.id === wanted)) return wanted
  const paused = sessions.value.find((s) => s.state === 'break')
  return (paused ?? sessions.value[0])?.id ?? null
})
const selected = computed(() => sessions.value.find((s) => s.id === selectedId.value) ?? null)
const select = (id: string) => router.replace({ query: { ...route.query, session: id } })
const sessionOptions = computed(() =>
  sessions.value.map((s) => ({
    value: s.id,
    label: `#${s.id} ${sessionTitle(s)} (${s.state === 'break' ? 'paused' : isLive(s) ? 'running' : 'ended'})`
  }))
)

const allowEval = computed(() => !!config.value?.allow_eval)
const dbg = useXdebugDebugger(api, selected, allowEval)

// Saved breakpoints (server PR #401). The server sends a change to the
// paused session before it answers, so the session's states are re-read after
// each change from here; an agent's change comes as `breakpoints.changed`.
// Own changes and their `breakpoints.changed` echo share one debounced re-read.
const reloadSessionBreakpoints = useDebounceFn(() => dbg.reloadBreakpoints(), 300)
const bps = useXdebugBreakpoints(api, () => reloadSessionBreakpoints())

onXdebugMessage((message) => {
  list.apply(message)
  dbg.apply(message)
  bps.apply(message)
  if (message.event === 'breakpoints.changed' && selected.value?.driver === 'here') reloadSessionBreakpoints()
})
onXdebugReconnect(() => {
  list.load()
  dbg.refresh()
  if (showBreakpoints.value) bps.load()
})
onMounted(() => list.load())
useIntervalFn(() => list.tick(), 30_000)

// Controls of a session Buggregator drives (server PR #392); `now` ticks the idle countdown.
const now = useNow({ interval: 1000 })
const ctl = useXdebugControl(api, selected, computed(() => now.value.getTime()))
// Older servers have no `mode`: the page stays read-only, as before.
const hasModes = computed(() => !!config.value?.mode)
const showControls = computed(() => !!selected.value && (selected.value.driver === 'here' || (hasModes.value && config.value?.mode !== 'proxy')))
// What the script does after a command from here; values on screen are from the last stop.
const runningText = computed(() => {
  if (ctl.lastCommand.value === 'detach') return 'Releasing the script: it runs on to the end.'
  if (ctl.lastCommand.value === 'stop') return 'Stopping the request.'
  return 'Running until the script pauses again. Values below are from the last stop.'
})

// The timeline of a session driven here: who stepped, and agents may step too.
const timelineText = computed(() => selected.value?.driver === 'here'
  ? { pausedBy: ctl.lastBy.value ? `last step: ${ctl.lastBy.value}` : 'stopped here', hint: 'MCP calls an agent made in this session.' }
  : {})
const agentDriving = computed(() => selected.value?.state === 'running' && selected.value.last_continuation_by === 'agent')

const ideAddr = computed(() => config.value?.ide_addr ?? '127.0.0.1:9004')
const port = (addr: string | undefined) => addr?.split(':').pop() ?? ''

// After a step (IDE or here), the old values stay on screen until the next
// pause. The stack decides, not only the stale flag, so the code and the
// control bar do not blink between the `running` event and the stale mark.
const stepping = computed(() => !!selected.value && selected.value.state === 'running' && (dbg.stale.value || dbg.stack.value.length > 0))
const live = computed(() => !!selected.value && isLive(selected.value))
const showDebugger = computed(() => !!selected.value && (selected.value.state === 'break' || stepping.value))

const frame = computed(() => dbg.currentFrame.value)
const crumb = computed(() => splitPath(frame.value?.file ?? selected.value?.last_file))
const crumbLine = computed(() => frame.value?.line ?? selected.value?.last_line)
const breakpointLines = computed(() => dbg.breakpoints.value
  .filter((b) => b.line && b.file === (dbg.source.value?.file ?? frame.value?.file))
  .map((b) => b.line as number))

// Buggregator drives the selected session: the gutter and the panel edit.
const drivenHere = computed(() => selected.value?.driver === 'here')
// Mode proxy and older servers: no saved breakpoints (today's page).
const showBreakpoints = computed(() => !!config.value?.enabled && (drivenHere.value || (hasModes.value && config.value.mode !== 'proxy')))
const bpReadOnly = computed(() => selected.value?.driver === 'ide')
const bpRows = computed(() => breakpointRows(bps.list.value, dbg.breakpoints.value, drivenHere.value))
const bpOn = computed(() => bps.list.value.filter((b) => b.enabled).length)
const gutter = computed(() => gutterMarks(dbg.source.value?.file, bps.list.value, dbg.breakpoints.value, drivenHere.value))
const toggleBreakpoint = (line: number) => {
  const file = dbg.source.value?.file
  if (file) bps.toggleLine(file, line)
}
watch(showBreakpoints, (on) => { if (on && bps.state.value === 'idle') bps.load() }, { immediate: true })

const [DefineBreakpoints, ReuseBreakpoints] = createReusableTemplate()

const savedText = computed(() => {
  const n = bpOn.value
  if (!n) return 'your breakpoints'
  return `your ${n} saved ${wordOf(n, 'breakpoint')}`
})
// Standalone never calls the IDE: its guide leaves the IDE out.
const setupSection = computed(() => (config.value?.mode === 'standalone' ? 'xdebug-standalone' : 'xdebug'))
const settingsButton = useTemplateRef<InstanceType<typeof XdebugSettingsButton>>('settingsButton')

const contextLabel = (name: string) => (name === 'User defined constants' ? 'User constants' : name)
// Variable scopes as tabs; they wait while the script runs.
const scopeTabs = computed(() =>
  dbg.contexts.value.map((c) => ({ id: String(c.id), label: contextLabel(c.name), disabled: !dbg.paused.value }))
)

const dismiss = async (id: string) => {
  try {
    await list.dismiss(id)
  } catch {
    // A session that came back to life cannot be dismissed; the list shows it as live.
    list.load()
  }
}

const sessionsLabel = computed(() => plainCountOf(sessions.value.length, 'session'))

// The pick is written into the URL, so the selection stays put while that
// session runs; it moves only when the session is gone.
watch(selectedId, (id) => {
  if (id && route.query.session !== id) router.replace({ query: { ...route.query, session: id } })
}, { immediate: true })
</script>

<template>
  <DefineBreakpoints>
    <XdebugPanel
      title="Breakpoints"
      :count="bps.list.value.length"
      :note="bps.list.value.length && !bpReadOnly ? `${bpOn} on` : ''"
    >
      <XdebugBreakpoints
        :rows="bpRows"
        :read-only="bpReadOnly"
        :allow-eval="allowEval"
        :show-hits="drivenHere && dbg.paused.value"
        :busy="bps.busy.value"
        :row-error="bps.rowError.value"
        :load-error="bps.state.value === 'error'"
        :save-condition="bps.setCondition"
        @enable="bps.setEnabled"
        @remove="bps.remove"
        @retry="bps.load()"
      >
        <XdebugBreakpointAdd
          v-if="!bpReadOnly && bps.state.value !== 'error'"
          :add="bps.add"
          :find-files="api.findFiles"
          :adding="bps.adding.value"
          :server-error="bps.addError.value"
          @edit="bps.clearAddError()"
        />
      </XdebugBreakpoints>
    </XdebugPanel>
  </DefineBreakpoints>

  <PageFrame title="Xdebug">
    <template
      v-if="config?.enabled"
      #title
    >
      <span class="xdebug-page__count">{{ sessionsLabel }}</span>
    </template>
    <template #controls>
      <span
        v-if="config?.enabled && (!hasModes || config.mode === 'proxy')"
        class="xdebug-page__tag xdebug-page__hide-s"
        :title="`Xdebug connects to ${config.addr}; Buggregator forwards to your IDE at ${config.ide_addr}`"
      >
        <IconSvg
          name="check"
          size="xs"
        />proxy :{{ port(config.addr) }} <IconSvg
          name="arrow-right"
          size="xs"
        /> IDE :{{ port(config.ide_addr) }}
      </span>
      <span
        v-if="config?.enabled"
        class="xdebug-page__tag xdebug-page__hide-s"
      >
        <IconSvg
          v-if="!allowEval"
          name="lock"
          size="xs"
        />{{ allowEval ? 'eval on' : 'eval off' }}
      </span>
      <XdebugSettingsButton
        v-if="config?.enabled && hasModes"
        ref="settingsButton"
        :config="config"
        @saved="list.setSettings"
      />
      <SetupHelpButton
        v-if="config?.enabled"
        :section-id="setupSection"
        section-title="Xdebug"
      />
    </template>

    <div class="xdebug-page">
      <!-- page states before there is anything to debug -->
      <SkeletonLoader
        v-if="list.state.value === 'loading'"
        variant="card"
        :rows="6"
        aria-label="Loading Xdebug sessions"
      />

      <StatusPanel
        v-else-if="list.state.value === 'error'"
        tone="error"
        title="Could not load the Xdebug proxy"
        text="The server did not answer /api/xdebug. It may be an older Buggregator without the Xdebug module."
        action-label="Try again"
        @action="list.load()"
      />

      <SetupGuide
        v-else-if="!config?.enabled"
        section-id="xdebug-off"
        section-title="Xdebug"
      />

      <XdebugWaiting
        v-else-if="!sessions.length"
        :config="config"
        :section-id="setupSection"
        :saved-text="savedText"
        @settings="settingsButton?.show($event)"
      >
        <template
          v-if="showBreakpoints"
          #default
        >
          <ReuseBreakpoints />
        </template>
      </XdebugWaiting>

      <!-- the debugger -->
      <div
        v-else
        class="xdebug-page__grid"
      >
        <aside
          class="xdebug-page__side"
          aria-label="Debug panels"
        >
          <XdebugPanel
            class="xdebug-page__sessions"
            title="Sessions"
            :count="sessions.length"
          >
            <XdebugSessionRow
              v-for="s in sessions"
              :key="s.id"
              :session="s"
              :selected="s.id === selectedId"
              :stepping="s.id === selectedId && stepping"
              :ide-addr="ideAddr"
              @select="select(s.id)"
              @dismiss="dismiss(s.id)"
            />
          </XdebugPanel>

          <template v-if="showDebugger">
            <XdebugPanel
              title="Variables"
              :note="dbg.frame.value > 0 ? `frame #${dbg.frame.value}` : ''"
            >
              <Tabs
                class="xdebug-tabs"
                :tabs="scopeTabs"
                :current="String(dbg.contextId.value)"
                label="Variable scope"
                @select="dbg.selectContext(Number($event))"
              />
              <p
                v-if="dbg.varsState.value === 'error'"
                class="xdebug-page__err"
              >
                <IconSvg
                  name="alert"
                  size="xs"
                />Could not read the variables.
              </p>
              <XdebugVarTree
                v-else
                :vars="dbg.variables.value"
                :open="dbg.openRows.value"
                :changed="dbg.changed.value"
                :loading="dbg.varsState.value === 'loading'"
                :stale="dbg.stale.value || dbg.varsState.value === 'loading'"
                @toggle="(name) => dbg.toggleRow(name)"
                @expand="(name, page) => dbg.expand(name, page)"
                @show-full="(name) => dbg.showFull(name)"
              />
            </XdebugPanel>

            <XdebugPanel
              title="Watch"
              :count="dbg.watches.value.length || null"
              folded
            >
              <XdebugWatches
                :rows="dbg.watches.value"
                :allow-eval="allowEval"
                :paused="dbg.paused.value"
                @add="dbg.addWatch"
                @remove="dbg.removeWatch"
              />
            </XdebugPanel>

            <XdebugPanel
              title="Call stack"
              :count="dbg.stack.value.length"
            >
              <XdebugCallStack
                :frames="dbg.stack.value"
                :selected="dbg.frame.value"
                :disabled="!dbg.paused.value"
                @select="dbg.selectFrame"
              />
            </XdebugPanel>
          </template>

          <ReuseBreakpoints v-if="showBreakpoints" />
        </aside>

        <section
          class="xdebug-page__mid"
          aria-label="Source"
        >
          <div class="xdebug-page__msel">
            <SelectField
              id="xdebug-session-select"
              label="Session"
              hide-label
              size="md"
              mono
              :options="sessionOptions"
              :model-value="selectedId ?? ''"
              @update:model-value="select"
            />
          </div>

          <div
            v-if="ctl.error.value"
            class="xdebug-page__banner xdebug-page__banner--err"
            role="alert"
          >
            <IconSvg
              name="alert"
              size="xs"
            />
            <span>{{ ctl.error.value }}</span>
            <AppButton
              class="xdebug-page__banner-act"
              variant="quiet"
              size="sm"
              @click="ctl.dismissError()"
            >
              Dismiss
            </AppButton>
          </div>

          <div
            v-if="stepping && agentDriving"
            class="xdebug-page__banner xdebug-page__banner--agent"
            role="status"
          >
            <IconSvg
              name="agent"
              size="xs"
            />
            <span>{{ ctl.lastBy.value === 'an agent' ? 'An agent' : `The ${ctl.lastBy.value}` }} resumed the script via MCP, waiting for the next pause.</span>
          </div>
          <div
            v-else-if="stepping"
            class="xdebug-page__banner"
            role="status"
          >
            <span class="xdebug-page__spin" />
            <span v-if="selected?.driver === 'here'">{{ runningText }}</span>
            <span v-else>The IDE resumed the script, waiting for the next pause. Values are from the last stop.</span>
          </div>

          <template v-if="showDebugger">
            <XdebugControlBar
              v-if="showControls"
              :key="selected?.id"
              :can-control="ctl.canControl.value"
              :pending="ctl.pending.value"
              :driven-by-ide="ctl.drivenByIde.value"
              :running="selected?.state === 'running'"
              :agent-driving="agentDriving"
              :idle-left="ctl.idleLeft.value"
              :last-by="ctl.lastBy.value"
              @command="ctl.send"
            />
            <div class="xdebug-page__edhd">
              <span
                class="xdebug-page__crumb"
                :title="frame?.file"
              >{{ crumb.dir }}<b>{{ crumb.name }}</b>:{{ crumbLine }}</span>
              <span
                v-if="!showControls"
                class="xdebug-page__pill"
                tabindex="0"
                title="This version is read-only: resume and step from your IDE. Buttons here come in a later version."
              >
                <IconSvg
                  name="lock"
                  size="xs"
                /><span>Stepping: in your IDE</span>
              </span>
            </div>
            <XdebugCodeView
              class="xdebug-page__code"
              :source="dbg.source.value"
              :line="frame?.line ?? null"
              :is-top-frame="dbg.frame.value === 0"
              :breakpoint-lines="breakpointLines"
              :editable="drivenHere && showControls"
              :marks="gutter"
              :loading="dbg.sourceState.value === 'loading' || dbg.stackState.value === 'loading'"
              :error="dbg.stackState.value === 'error' ? 'Could not read the call stack.' : dbg.sourceError.value"
              :stale="dbg.stale.value"
              @toggle="toggleBreakpoint"
            />
          </template>

          <div
            v-else-if="selected && live"
            class="xdebug-page__center"
          >
            <div class="xdebug-page__empty">
              <IconSvg
                name="play"
                size="xs"
                class="xdebug-page__empty-ico"
              />
              <h2>Running</h2>
              <p>No breakpoint hit yet. Source, variables and stack appear when the script pauses.</p>
              <p
                v-if="selected.last_file"
                class="xdebug-page__muted"
              >
                Last known: <code>{{ crumb.name }}:{{ selected.last_line }}</code>
              </p>
            </div>
          </div>

          <div
            v-else-if="selected"
            class="xdebug-page__center"
          >
            <div
              class="xdebug-page__callout"
              :class="{ 'xdebug-page__callout--done': isNormalEnd(selected) }"
              role="status"
            >
              <IconSvg
                :name="isNormalEnd(selected) ? 'check' : 'alert'"
                size="xs"
              />
              <div>
                <p>
                  <b>{{ closedTitle(selected) }}</b>
                  {{ closedReasonText(selected.closed_reason, ideAddr, config?.idle_timeout_seconds) }}
                </p>
                <p v-if="selected.closed_reason === 'idle_detached'">
                  A paused script holds a PHP worker, the session file and any open transaction, so Buggregator lets idle
                  ones go. Change it with <code>xdebug.idle_timeout</code>.
                </p>
                <p v-if="selected.closed_reason === 'ide_unreachable'">
                  Start listening in your IDE on port {{ port(ideAddr) }}, or change <code>xdebug.ide_addr</code>.
                </p>
                <AppButton
                  class="xdebug-page__dismiss"
                  @click="dismiss(selected.id)"
                >
                  Dismiss
                </AppButton>
              </div>
            </div>
          </div>
        </section>

        <XdebugAgentTimeline
          class="xdebug-page__agent"
          :calls="dbg.agentLog.value"
          :inflight="dbg.inflight.value"
          :paused-at="selected?.state === 'break' ? selected.paused_at : ''"
          :paused-file="selected?.last_file"
          :paused-line="selected?.last_line"
          v-bind="timelineText"
        />
      </div>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
.xdebug-page {
  @apply flex flex-col h-full min-h-0 bg-gray-50 dark:bg-gray-900;
}

.xdebug-page__count {
  @apply ml-2 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap;
}

.xdebug-page__tag {
  @apply inline-flex items-center gap-1 h-6 px-2 rounded border text-2xs whitespace-nowrap;
  @apply border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300;
}

.xdebug-page__hide-s {
  // Beside the menu there is no room for them and the title.
  @media (max-width: 1023px) {
    @apply hidden;
  }
}

.xdebug-page__grid {
  @apply flex-1 min-h-0 grid;

  // The code takes the whole width beside the panels; the agent lies under both.
  grid-template: minmax(0, 1fr) auto / minmax(240px, 320px) minmax(0, 1fr);

  @media (max-width: 767px) {
    @apply flex flex-col overflow-auto;
  }
}

.xdebug-page__side {
  @apply min-h-0 overflow-auto border-r border-[color:var(--edge)] bg-[var(--card)];

  @media (max-width: 767px) {
    @apply order-2 overflow-visible border-r-0 flex-none;
  }
}

.xdebug-page__sessions {
  @media (max-width: 767px) {
    @apply hidden;
  }
}

.xdebug-tabs {
  @apply px-2 py-1.5 border-b border-gray-200 dark:border-gray-700;
}

.xdebug-page__mid {
  @apply flex flex-col min-w-0 min-h-0;

  @media (max-width: 767px) {
    @apply order-1 flex-none;
  }
}

.xdebug-page__msel {
  @apply hidden;

  @media (max-width: 767px) {
    @apply flex px-3 py-2 border-b border-[color:var(--edge)] bg-[var(--card)];
  }
}

.xdebug-page__edhd {
  @apply flex items-center gap-2.5 h-10 px-3 flex-none min-w-0 border-b border-[color:var(--edge)] bg-[var(--page)];
}

.xdebug-page__crumb {
  @apply flex-1 min-w-0 truncate font-mono text-xs text-gray-600 dark:text-gray-300;

  b {
    @apply text-gray-900 dark:text-white;
  }
}

.xdebug-page__pill {
  @apply inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full border border-dashed whitespace-nowrap cursor-help;
  @apply text-2xs font-semibold border-gray-300 text-gray-600 dark:border-gray-600 dark:text-gray-300;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;

  @media (max-width: 767px) {
    span {
      @apply sr-only;
    }
  }
}

.xdebug-page__code {
  @apply flex-1 min-h-0;

  @media (max-width: 767px) {
    @apply flex-none max-h-[260px];
  }
}

.xdebug-page__banner {
  @apply flex items-center gap-2 px-3 py-1.5 flex-none text-xs border-b;
  @apply bg-green-50 text-gray-800 border-gray-200 dark:bg-green-500/10 dark:text-gray-200 dark:border-gray-700;
}

.xdebug-page__banner--agent {
  @apply bg-violet-50 text-violet-800 dark:bg-violet-500/10 dark:text-violet-300;

  .icon-svg {
    @apply w-3.5 h-3.5;
  }
}

.xdebug-page__banner--err {
  @apply bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300;

  .icon-svg {
    @apply w-3.5 h-3.5;
  }

  .xdebug-page__banner-act {
    @apply ml-auto;
  }
}

.xdebug-page__spin {
  @apply inline-block w-2.5 h-2.5 rounded-full border-[1.5px] border-green-700 border-r-transparent animate-spin dark:border-green-400 dark:border-r-transparent;

  @media (prefers-reduced-motion: reduce) {
    @apply animate-none;
  }
}

.xdebug-page__agent {
  @apply col-span-full overflow-auto;

  max-height: 40vh;
  border-top: 1px solid var(--edge);

  @media (max-width: 767px) {
    @apply order-3 flex-none max-h-none;
  }
}

.xdebug-page__center {
  @apply flex flex-1 justify-center p-6 overflow-auto;

  // Centred with margins, not align-items: a block taller than the screen
  // then scrolls from its top instead of being cut off above it.
  > * {
    @apply my-auto;
  }
}

.xdebug-page__empty {
  @apply flex flex-col items-center gap-2 max-w-md text-center text-sm text-gray-600 dark:text-gray-300;

  h2 {
    @apply text-base font-semibold text-gray-900 dark:text-white;
  }

  code {
    @apply font-mono text-xs px-1 rounded bg-gray-100 dark:bg-gray-800;
  }
}

.xdebug-page__empty-ico {
  @apply w-8 h-8 text-gray-500 dark:text-gray-400;
}

.xdebug-page__callout {
  @apply flex gap-2 max-w-lg p-3 rounded border text-sm;
  @apply border-rose-200 bg-rose-50 text-gray-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-gray-200;

  > .icon-svg {
    @apply w-4 h-4 mt-0.5 text-rose-700 dark:text-rose-400;
  }

  p + p,
  .xdebug-page__dismiss {
    @apply mt-2;
  }

  code {
    @apply font-mono text-xs;
  }
}

.xdebug-page__callout--done {
  @apply border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/60;

  > .icon-svg {
    @apply text-green-700 dark:text-green-400;
  }
}

.xdebug-page__muted {
  @apply text-xs text-gray-500 dark:text-gray-400;
}

.xdebug-page__err {
  @apply flex items-center gap-1.5 px-3 py-2 text-xs text-rose-700 dark:text-rose-400;
}
</style>
