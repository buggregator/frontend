<script lang="ts" setup>
import { computed, onMounted, ref, useId } from 'vue'
import {
  CallConversation,
  callOutcome,
  formatClock,
  formatMs,
  GenaiLabel,
  modelName,
  ProviderGlyph,
  TokenBreakdown,
  type GenAICall,
  type GenAICallDetail,
  type Run
} from '@/entities/genai'
import { useDialogFocus } from '@/shared/lib/use-dialog-focus'
import { EventTypes, RouteName } from '@/shared/types'
import { IconSvg, SkeletonLoader, StatusPanel, tabIdOf, Tabs } from '@/shared/ui'
import type { CallTab } from '../../lib'
import CallRequest from './call-request.vue'
import CallRun from './call-run.vue'
import CallTools from './call-tools.vue'

// One call beside its chat: tokens, cost and settings, what it sent whole, its
// tools and its run. `modal`: over the page (no room beside the text), focus
// stays inside.
type Props = {
  // As in the chat: shown at once, before the details are in.
  call: GenAICall
  number: number
  detail: GenAICallDetail | null
  run: Run | null
  state: 'loading' | 'ready' | 'error'
  error: string
  // Gone from the server: no «Try again».
  deleted?: boolean
  tab: CallTab
  hasPrevious?: boolean
  hasNext?: boolean
  // The only call of its chat: no list to go back to, nowhere to step.
  single?: boolean
  modal?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  // To the list of calls.
  back: []
  retry: []
  step: [delta: 1 | -1]
  open: [call: GenAICall]
  'update:tab': [tab: CallTab]
  'only-run': []
}>()

const root = ref<HTMLElement | null>(null)
const uid = useId()

if (props.modal) useDialogFocus(root, () => emit('close'))
// A single call is there from the start: nobody opened it.
else if (!props.single) onMounted(() => root.value?.focus({ preventScroll: true }))

const outcome = computed(() => callOutcome(props.call))
const clock = computed(() => formatClock(props.call.started_at))
const timing = computed(() => {
  const { stream, ttft_ms: first, duration_ms: ms } = props.call
  return `${formatMs(ms)}${stream && first !== null ? ` · first token ${formatMs(first)}` : ''}`
})

const tabs = computed(() => {
  const { detail, run } = props
  return [
    { id: 'request', label: 'Call' },
    { id: 'conversation', label: 'Messages', count: detail ? detail.messages.length + detail.omitted_messages : undefined },
    { id: 'tools', label: 'Tools', count: detail?.tools.length },
    ...(run ? [{ id: 'run', label: 'Run', count: run.calls.length }] : [])
  ]
})
const current = computed(() => (tabs.value.some((t) => t.id === props.tab) ? props.tab : 'request'))
const onEscape = (e: KeyboardEvent) => {
  // The dialog's focus trap has its own Escape.
  if (props.modal || props.single) return
  e.stopPropagation()
  emit('close')
}
</script>

<template>
  <aside
    ref="root"
    class="call-panel"
    :class="{ 'call-panel--modal': modal }"
    :role="modal ? 'dialog' : undefined"
    :aria-modal="modal ? 'true' : undefined"
    aria-label="Call"
    tabindex="-1"
    data-test="genai-call-panel"
    @keydown.esc="onEscape"
  >
    <header class="call-panel__head">
      <div class="call-panel__title">
        <button
          v-if="!single"
          type="button"
          class="call-panel__back"
          title="Back to the calls (Esc)"
          data-test="genai-panel-back"
          @click="emit('back')"
        >
          <IconSvg
            name="arrow-left"
            size="xs"
          />
          Calls
        </button>
        <span class="call-panel__number">#{{ number }}</span>
        <ProviderGlyph :provider="call.provider" />
        <h2>{{ modelName(call) }}</h2>
        <div class="call-panel__buttons">
          <template v-if="!single">
            <button
              type="button"
              aria-label="Previous call"
              title="Previous call"
              :disabled="!hasPrevious"
              @click="emit('step', -1)"
            >
              <IconSvg
                name="chevron-up"
                size="xs"
              />
            </button>
            <button
              type="button"
              aria-label="Next call"
              title="Next call"
              :disabled="!hasNext"
              @click="emit('step', 1)"
            >
              <IconSvg
                name="chevron-down"
                size="xs"
              />
            </button>
          </template>
          <button
            v-if="modal"
            type="button"
            aria-label="Close the call"
            title="Close (Esc)"
            @click="emit('close')"
          >
            <IconSvg
              name="times"
              size="xs"
            />
          </button>
        </div>
      </div>
      <div class="call-panel__meta">
        <span>{{ clock.day }} {{ clock.time }}</span>
        <span>{{ timing }}</span>
        <GenaiLabel
          v-if="outcome.text"
          :tone="outcome.failed ? 'error' : 'plain'"
        >
          {{ outcome.text }}
        </GenaiLabel>
        <span class="call-panel__links">
          <RouterLink
            v-if="call.event_uuid"
            :to="{ name: RouteName.EventPage, params: { type: EventTypes.HttpDump, id: call.event_uuid } }"
          >HTTP dump</RouterLink>
          <GenaiLabel v-else>no HTTP dump · span</GenaiLabel>
          <RouterLink
            v-if="call.trace_id"
            :to="{ name: RouteName.SentryTraceDetail, params: { traceId: call.trace_id } }"
          >Trace</RouterLink>
        </span>
      </div>
    </header>

    <div class="call-panel__tabs">
      <Tabs
        :tabs="tabs"
        :current="current"
        label="Call view"
        :panel-id="`${uid}-panel`"
        test-prefix="genai-tab-"
        @select="emit('update:tab', $event as CallTab)"
      />
    </div>

    <div
      :id="`${uid}-panel`"
      class="call-panel__body"
      role="tabpanel"
      tabindex="0"
      :aria-labelledby="tabIdOf(`${uid}-panel`, current)"
    >
      <StatusPanel
        v-if="state === 'error'"
        tone="error"
        :title="deleted ? 'No such call' : 'Could not load the call'"
        :text="error"
        :action-label="deleted ? '' : 'Try again'"
        compact
        @action="emit('retry')"
      />
      <SkeletonLoader
        v-else-if="!detail"
        variant="card"
        aria-label="Loading the call"
      />
      <template v-else-if="current === 'request'">
        <p
          v-if="detail.error"
          class="call-panel__error"
        >
          {{ detail.error }}
        </p>
        <TokenBreakdown :call="detail" />
        <CallRequest :call="detail" />
      </template>
      <CallConversation
        v-else-if="current === 'conversation'"
        :key="detail.id"
        :call="detail"
      />
      <CallTools
        v-else-if="current === 'tools'"
        :tools="detail.tools"
      />
      <CallRun
        v-else-if="run"
        :run="run"
        :call="detail"
        @open="emit('open', $event)"
        @only-run="emit('only-run')"
      />
    </div>
  </aside>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.call-panel {
  @include g.tokens;

  display: flex;
  flex-direction: column;
  min-width: 0;
  border-left: 1px solid var(--g-line);
  background: var(--g-bg);

  &:focus {
    outline: none;
  }
}

.call-panel--modal {
  @include g.drawer;
}

.call-panel__head {
  padding: 12px 16px 10px;
  border-bottom: 1px solid var(--g-line);
}

.call-panel__title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--g-muted);
  font-size: 13px;

  h2 {
    @include g.ellipsis;

    font-size: 16px;
    font-weight: 600;
    color: var(--g-strong);
  }
}

.call-panel__back {
  @include g.button;
}

.call-panel__number {
  @include g.mono(13px);

  font-weight: 600;
  color: var(--g-strong);
}

.call-panel__error {
  @include g.error-box;
}

.call-panel__buttons {
  display: flex;
  gap: 4px;
  margin-left: auto;

  button {
    @include g.icon-button;
  }
}

.call-panel__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin-top: 6px;
  color: var(--g-muted);
  font-size: 12px;
}

.call-panel__links {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;

  a {
    @include g.focus;

    color: var(--g-accent);

    &:hover {
      text-decoration: underline;
    }
  }
}

.call-panel__tabs {
  padding: 8px 16px;
  border-bottom: 1px solid var(--g-line);
}

.call-panel__body {
  @include g.focus(-2px);

  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 14px 16px 24px;
  overflow-y: auto;
}
</style>
