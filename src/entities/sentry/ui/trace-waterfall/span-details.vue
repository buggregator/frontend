<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { IconSvg } from '@/shared/ui'
import { Tabs, tabIdOf } from '@/shared/ui/tabs'
import { SOURCE_LABEL, formatAttrValue, otelException, splitOtelAttributes } from '../../lib/otel'
import type { SentrySpan } from '../../types'

// One span opened in the waterfall (#6523, design A-2 / A-5 / A-6): the
// exception first, then Attributes / Events / Links / Resource. On a phone it
// is a full-screen sheet over the list.
type Props = {
  span: SentrySpan
  traceId?: string
  // Time in the span itself, not in its children (the call graph knows it, #9243).
  selfMs?: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

type Tab = 'overview' | 'attributes' | 'events' | 'links' | 'resource'

const parts = computed(() => splitOtelAttributes(props.span.attributes))
const exception = computed(() => otelException(parts.value.events))
// Go and Java stacks run to dozens of lines: the first few, the rest on demand.
const STACK_PREVIEW = 8
const stackLines = computed(() => (exception.value?.stacktrace ?? '').split('\n'))
const fullStack = ref(false)
const stackShown = computed(() =>
  fullStack.value
    ? stackLines.value.join('\n')
    : stackLines.value.slice(0, STACK_PREVIEW).join('\n')
)

const sourceLabel = computed(() => (props.span.source ? SOURCE_LABEL[props.span.source] : ''))

const attrEntries = computed(() => Object.entries(parts.value.attributes))
const resourceEntries = computed(() => Object.entries(parts.value.resource))

const RESOURCE_PREVIEW = 4
const ATTR_PREVIEW = 8

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const formatOffset = (ms: number) => (ms < 0 ? `\u2212${Math.abs(ms)} ms` : `+${ms} ms`)

const spanRows = computed(() =>
  [
    ['trace_id', props.traceId ?? ''],
    ['span_id', props.span.span_id],
    ['parent_span_id', props.span.parent_span_id ?? ''],
    ['kind', parts.value.kind ?? ''],
    ['status', props.span.status ?? ''],
    // OTel status lives here, not among the attributes (reviewer, #359).
    ['status_code', str(parts.value.status.code)],
    ['status_description', str(parts.value.status.description)],
    ['peer_address', props.span.peer_address ?? ''],
    // Skewed host clocks can put a span before the root: a real minus sign.
    ['start', formatOffset(props.span.start_offset_ms)],
    ['duration', `${props.span.duration_ms} ms`],
    ['self_time', props.selfMs === undefined ? '' : `${Math.round(props.selfMs * 10) / 10} ms`],
    [
      'scope',
      parts.value.scope
        ? [parts.value.scope.name, parts.value.scope.version].filter(Boolean).join(' ')
        : ''
    ]
  ].filter(([, v]) => v !== '')
)

const tabs = computed(() => {
  const list: { id: Tab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'attributes', label: 'Attributes', count: attrEntries.value.length }
  ]
  // A Sentry SDK span has no events, links or resource: no empty tabs for it.
  if (props.span.source === 'otel') {
    list.push(
      { id: 'events', label: 'Events', count: parts.value.events.length },
      { id: 'links', label: 'Links', count: parts.value.links.length },
      { id: 'resource', label: 'Resource', count: resourceEntries.value.length }
    )
  }
  return list
})

const active = ref<Tab>('overview')
const uid = useId()

const select = (id: Tab) => {
  active.value = id
}

const title = computed(() => props.span.description || props.span.op)
const subtitle = computed(() =>
  [props.span.service_name, parts.value.kind, `${props.span.duration_ms} ms`]
    .filter(Boolean)
    .join(' · ')
)

// Phone: a sheet over the list; Esc and the close button bring focus back.
const closeBtn = ref<HTMLButtonElement | null>(null)
const isPhone = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => {
  document.addEventListener('keydown', onKey)
  if (isPhone()) closeBtn.value?.focus()
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <section
    class="span-details"
    :aria-label="`Span ${title}`"
    data-test="span-details"
  >
    <header class="span-details__head">
      <button
        ref="closeBtn"
        type="button"
        class="span-details__close"
        aria-label="Close span details"
        @click="emit('close')"
      >
        <IconSvg
          name="arrow-left"
          size="md"
        />
        <span>Spans</span>
      </button>
      <div class="span-details__heading">
        <span class="span-details__title">{{ title }}</span>
        <span class="span-details__sub">{{ subtitle }}</span>
        <span
          v-if="span.is_error"
          class="span-details__error"
        >Error</span>
      </div>
      <span
        v-if="sourceLabel"
        class="span-details__source"
        data-test="span-source"
      >{{
        sourceLabel
      }}</span>
    </header>

    <Tabs
      class="span-details__tabs"
      :tabs="tabs"
      :current="active"
      label="Span details"
      :panel-id="`${uid}-panel`"
      test-prefix="span-tab-"
      @select="select($event as Tab)"
    />

    <div
      :id="`${uid}-panel`"
      role="tabpanel"
      :aria-labelledby="tabIdOf(`${uid}-panel`, active)"
      class="span-details__panel"
    >
      <!-- Overview: the exception large, then attributes | span + resource -->
      <div
        v-if="active === 'overview'"
        class="span-details__overview"
      >
        <div class="span-details__col">
          <div
            v-if="exception"
            class="span-details__exception"
            data-test="span-exception"
          >
            <div class="span-details__ex-type">
              {{ exception.type }}
            </div>
            <div class="span-details__ex-msg">
              {{ exception.message }}
            </div>
            <pre
              v-if="exception.stacktrace"
              class="span-details__ex-stack"
              data-test="span-stack"
            >{{ stackShown }}</pre>
            <button
              v-if="stackLines.length > STACK_PREVIEW"
              type="button"
              class="span-details__more"
              :aria-expanded="fullStack"
              @click="fullStack = !fullStack"
            >
              {{ fullStack ? 'Show less' : `Show full stack (${stackLines.length} lines)` }}
            </button>
            <div class="span-details__ex-note">
              From the event «exception» of the span
            </div>
          </div>

          <div
            v-if="attrEntries.length"
            class="span-details__block"
          >
            <div class="span-details__block-title">
              Attributes
            </div>
            <dl class="span-details__table">
              <div
                v-for="[key, val] in attrEntries.slice(0, ATTR_PREVIEW)"
                :key="key"
                class="span-details__row"
              >
                <dt>{{ key }}</dt>
                <dd>{{ formatAttrValue(val) }}</dd>
              </div>
            </dl>
            <button
              v-if="attrEntries.length > ATTR_PREVIEW"
              type="button"
              class="span-details__more"
              @click="select('attributes')"
            >
              +{{ attrEntries.length - ATTR_PREVIEW }} more in Attributes
            </button>
          </div>
        </div>

        <div class="span-details__col">
          <div class="span-details__block">
            <div class="span-details__block-title">
              Span
            </div>
            <dl class="span-details__table">
              <div
                v-for="[key, val] in spanRows"
                :key="key"
                class="span-details__row"
              >
                <dt>{{ key }}</dt>
                <dd>{{ val }}</dd>
              </div>
            </dl>
          </div>

          <div
            v-if="resourceEntries.length"
            class="span-details__block"
          >
            <div class="span-details__block-title">
              Resource
            </div>
            <dl class="span-details__table">
              <div
                v-for="[key, val] in resourceEntries.slice(0, RESOURCE_PREVIEW)"
                :key="key"
                class="span-details__row"
              >
                <dt>{{ key }}</dt>
                <dd>{{ formatAttrValue(val) }}</dd>
              </div>
            </dl>
            <button
              v-if="resourceEntries.length > RESOURCE_PREVIEW"
              type="button"
              class="span-details__more"
              @click="select('resource')"
            >
              +{{ resourceEntries.length - RESOURCE_PREVIEW }} more in Resource
            </button>
          </div>
        </div>
      </div>

      <dl
        v-else-if="active === 'attributes' || active === 'resource'"
        class="span-details__table span-details__block"
      >
        <div
          v-for="[key, val] in active === 'attributes' ? attrEntries : resourceEntries"
          :key="key"
          class="span-details__row"
        >
          <dt>{{ key }}</dt>
          <dd>{{ formatAttrValue(val) }}</dd>
        </div>
        <p
          v-if="!(active === 'attributes' ? attrEntries : resourceEntries).length"
          class="span-details__none"
        >
          None.
        </p>
      </dl>

      <div
        v-else-if="active === 'events'"
        class="span-details__list"
      >
        <div
          v-for="(ev, i) in parts.events"
          :key="i"
          class="span-details__block"
        >
          <div class="span-details__block-title">
            {{ ev.name }}<span
              v-if="ev.time"
              class="span-details__time"
            > · {{ ev.time }}</span>
          </div>
          <dl class="span-details__table">
            <div
              v-for="(val, key) in ev.attributes"
              :key="String(key)"
              class="span-details__row"
            >
              <dt>{{ key }}</dt>
              <dd>{{ formatAttrValue(val) }}</dd>
            </div>
          </dl>
        </div>
        <p
          v-if="!parts.events.length"
          class="span-details__none"
        >
          No events.
        </p>
      </div>

      <div
        v-else
        class="span-details__list"
      >
        <div
          v-for="(link, i) in parts.links"
          :key="i"
          class="span-details__block"
        >
          <dl class="span-details__table">
            <div class="span-details__row">
              <dt>trace_id</dt>
              <dd>{{ link.trace_id }}</dd>
            </div>
            <div class="span-details__row">
              <dt>span_id</dt>
              <dd>{{ link.span_id }}</dd>
            </div>
            <div
              v-for="(val, key) in link.attributes"
              :key="String(key)"
              class="span-details__row"
            >
              <dt>{{ key }}</dt>
              <dd>{{ formatAttrValue(val) }}</dd>
            </div>
          </dl>
        </div>
        <p
          v-if="!parts.links.length"
          class="span-details__none"
        >
          No links.
        </p>
      </div>
    </div>

    <!-- Errors, logs and the profile of the span, from the view that opened it -->
    <slot name="related" />
  </section>
</template>

<style lang="scss" scoped>
.span-details {
  container: span-details / inline-size;
  color: var(--text);
  cursor: auto;
  font-size: 12px;
  line-height: 1.5;
}

.span-details__head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding-bottom: 8px;
}

.span-details__close {
  display: none;
}

.span-details__heading {
  @apply font-mono;

  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 2px 10px;
  align-items: baseline;
  min-width: 0;
}

.span-details__title {
  font-size: 12.5px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.span-details__sub {
  color: var(--text-2);
}

.span-details__error {
  color: var(--err);
  font-weight: 600;
}

.span-details__source {
  @apply font-mono;

  flex: none;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--field);
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 18px;
}

.span-details__panel {
  padding-top: 10px;
}

.span-details__overview {
  display: grid;
  gap: 10px;
  align-items: start;
}

/* Two columns when the panel itself is wide (the waterfall row), one in a side
   panel (the call graph, the request view), whatever the window (#9243). */
@container span-details (min-width: 44rem) {
  .span-details__overview {
    grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
  }
}

.span-details__col,
.span-details__list {
  display: grid;
  gap: 10px;
  min-width: 0;

  &:empty {
    display: none;
  }
}

.span-details__exception {
  padding: 9px 12px;
  border-radius: 6px;
  background: var(--err-bg);
}

.span-details__ex-type {
  color: var(--err);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.span-details__ex-msg {
  font-size: 13px;
  overflow-wrap: anywhere;
}

.span-details__ex-stack {
  @apply font-mono;

  margin: 8px 0 0;
  color: var(--text-2);
  font-size: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.span-details__ex-note {
  margin-top: 6px;
  color: var(--text-2);
}

.span-details__block {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
}

.span-details__block-title {
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.span-details__time {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
  font-weight: 400;
}

.span-details__table {
  margin: 0;
}

.span-details__row {
  @apply font-mono;

  display: flex;
  gap: 12px;
  padding: 5px 14px;
  border-top: 1px solid var(--edge);

  .span-details__block:not(:has(> .span-details__block-title)) > .span-details__table > &:first-child,
  dl.span-details__block > &:first-child {
    border-top: 0;
  }

  dt {
    flex: none;
    width: 38%;
    color: var(--text-3);
    overflow-wrap: anywhere;
  }

  dd {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }
}

.span-details__more {
  padding: 7px 14px;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  .span-details__exception & {
    padding: 4px 0 0;
  }
}

.span-details__none {
  padding: 8px 14px;
  color: var(--text-2);
}

/* Phone: a full-screen sheet over the span list (A-6). */
@media (max-width: 639px) {
  .span-details {
    position: fixed;
    z-index: var(--z-modal);
    inset: 0;
    padding: 0 12px 16px;
    overflow-y: auto;
    background: var(--page);
  }

  .span-details__head {
    position: sticky;
    z-index: 1;
    top: 0;
    flex-wrap: wrap;
    margin: 0 -12px;
    padding: 0 12px 8px;
    background: var(--page);
  }

  .span-details__close {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    width: 100%;
    min-height: 44px;
    margin-left: -4px;
    color: var(--link);
    font-size: 14px;
  }
}
</style>
