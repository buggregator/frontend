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

// One call beside the table: its conversation, tools, request and run.
// `modal`: over the page (no room beside the table), focus stays inside.
type Props = {
  // The table's row: shown at once, before the details are in.
  call: GenAICall | null
  detail: GenAICallDetail | null
  run: Run | null
  state: 'loading' | 'ready' | 'error'
  error: string
  tab: CallTab
  hasPrevious: boolean
  hasNext: boolean
  modal?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  retry: []
  step: [delta: 1 | -1]
  open: [id: string]
  'update:tab': [tab: CallTab]
  'only-run': []
}>()

const root = ref<HTMLElement | null>(null)
const uid = useId()

if (props.modal) useDialogFocus(root, () => emit('close'))
else onMounted(() => root.value?.focus())

const shown = computed(() => props.detail ?? props.call)
const outcome = computed(() => (shown.value ? callOutcome(shown.value) : null))
const timing = computed(() => {
  const call = shown.value
  if (!call) return ''
  const first = call.stream && call.ttft_ms !== null ? ` · first token ${formatMs(call.ttft_ms)}` : ''
  return `${formatMs(call.duration_ms)}${first}`
})
const step = computed(() => {
  const at = props.run?.calls.findIndex((c) => c.id === shown.value?.id) ?? -1
  return at < 0 ? '' : `step ${at + 1} of ${props.run!.calls.length}`
})

const tabs = computed(() => [
  { id: 'conversation', label: 'Conversation' },
  { id: 'tools', label: 'Tools', count: props.detail?.tools.length },
  { id: 'request', label: 'Request' },
  ...(props.run ? [{ id: 'run', label: 'Run', count: props.run.calls.length }] : [])
])
const current = computed(() =>
  tabs.value.some((t) => t.id === props.tab) ? props.tab : 'conversation'
)
const onEscape = (e: KeyboardEvent) => {
  // The dialog's focus trap has its own Escape.
  if (props.modal) return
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
        <template v-if="shown">
          <ProviderGlyph :provider="shown.provider" />
          <h2>{{ modelName(shown) }}</h2>
          <span>{{ shown.provider }}</span>
        </template>
        <h2 v-else>
          Call
        </h2>
        <div class="call-panel__buttons">
          <button
            type="button"
            aria-label="Previous call"
            title="Previous call"
            :disabled="!hasPrevious"
            @click="emit('step', -1)"
          >
            <IconSvg
              name="collapsed"
              class="call-panel__up"
            />
          </button>
          <button
            type="button"
            aria-label="Next call"
            title="Next call"
            :disabled="!hasNext"
            @click="emit('step', 1)"
          >
            <IconSvg name="collapsed" />
          </button>
          <button
            type="button"
            aria-label="Close the call"
            title="Close (Esc)"
            @click="emit('close')"
          >
            <IconSvg name="times" />
          </button>
        </div>
      </div>
      <div
        v-if="shown"
        class="call-panel__meta"
      >
        <span>{{ formatClock(shown.started_at).day }} {{ formatClock(shown.started_at).time }}</span>
        <span>{{ timing }}</span>
        <GenaiLabel
          v-if="outcome?.text"
          :tone="outcome.failed ? 'error' : 'plain'"
        >
          {{ outcome.text }}
        </GenaiLabel>
        <span v-if="step">{{ step }}</span>
        <span class="call-panel__links">
          <RouterLink
            v-if="shown.event_uuid"
            :to="{ name: RouteName.EventPage, params: { type: EventTypes.HttpDump, id: shown.event_uuid } }"
          >HTTP dump</RouterLink>
          <GenaiLabel v-else>no HTTP dump · span</GenaiLabel>
          <RouterLink
            v-if="shown.trace_id"
            :to="{ name: RouteName.SentryTraceDetail, params: { traceId: shown.trace_id } }"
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
        title="Could not load the call"
        :text="error"
        action-label="Try again"
        compact
        @action="emit('retry')"
      />
      <SkeletonLoader
        v-else-if="!detail"
        variant="card"
        aria-label="Loading the call"
      />
      <template v-else-if="current === 'conversation'">
        <TokenBreakdown :call="detail" />
        <CallConversation
          :key="detail.id"
          :call="detail"
        />
      </template>
      <CallTools
        v-else-if="current === 'tools'"
        :tools="detail.tools"
      />
      <CallRequest
        v-else-if="current === 'request'"
        :call="detail"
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
  position: fixed;
  inset: 0 0 0 auto;
  z-index: calc(var(--z-overlay) + 1);
  width: min(640px, 100vw);
  box-shadow: 0 0 32px rgb(0 0 0 / 30%);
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

.call-panel__buttons {
  display: flex;
  gap: 4px;
  margin-left: auto;

  button {
    @include g.focus;

    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 1px solid var(--g-line-2);
    border-radius: 4px;
    color: var(--g-text);

    &:hover:not(:disabled) {
      background: var(--g-hover);
    }

    &:disabled {
      opacity: 0.4;
    }

    @media (max-width: 767px) {
      width: 44px;
      height: 44px;
    }
  }

  :deep(svg) {
    width: 12px;
    height: 12px;
    fill: currentColor;
  }
}

.call-panel__up {
  transform: rotate(180deg);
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
