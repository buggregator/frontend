<script lang="ts" setup>
import { computed, toRef, useId, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { RequestTimeline, spansWithRoot } from '@/entities/sentry'
import { eventLink } from '@/shared/lib/event-link'
import { usePane, type OpenedEventProps } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import {
  EventTag,
  HeaderToolbarPortal,
  IconSvg,
  SectionCard,
  SkeletonLoader,
  StatusPanel,
  Tabs,
  tabIdOf,
  type EventSection
} from '@/shared/ui'
import { EventControls } from '../event-controls'
import { EventPageMapper, hasEventTabs } from '../event-page-mapper'
import { clock, clockHint } from '../event-stream/clock'
import { isWaiting } from '../event-stream/group-head'
import { useSeconds } from '../event-stream/use-seconds'
import { PageFrame } from '../page-frame'
import { useSameRequestSections } from '../same-request'
import TraceRelatedLogs from '../trace-related-logs/trace-related-logs.vue'
import { deskTitleOf, lastAtOf } from './desk-title'
import MomentList from './moment-list.vue'
import { markersOf, momentsOf } from './moments'
import MomentsCard from './moments-card.vue'
import RequestEvent from './request-event.vue'
import { sectionOfType, sectionOfView, spansOf, type DeskSection, type SpanSectionId } from './request-parts'
import RequestTrace from './request-trace.vue'
import SpanList from './span-list.vue'
import { useOpenedRequest } from './use-opened-request'
import { useSectionKeys } from './use-section-keys'

// What Desk shows on the right (design #12460): the request of the opened event
// and, in sections, all it did. The address names the event and so its section;
// one that has no event of its own stands in `?section=`. The address of a trace
// opens the same request, at Overview.
const props = defineProps<OpenedEventProps>()
defineSlots<{ default(): unknown }>()

const route = useRoute()
const router = useRouter()
const pane = usePane()

const request = useOpenedRequest(toRef(props, 'eventId'), toRef(props, 'traceId'))
const { items, detail, traceError, isTraceMissing, error: eventsError, traceIds, isRequest, isKnown, sections } = request

// ---- the head ----
const now = useSeconds((at) => isRequest.value && (!detail.value || detail.value.has_root === false) && isWaiting({ lastAt: lastAtOf(items.value) }, at), items)
// Any of its events may tell the name, whichever is open.
const store = useEventsStore()
const events = computed(() => {
  const ids = new Set(items.value.map(({ id }) => id))
  const own = store.allEvents().filter(({ uuid }) => ids.has(uuid))
  return props.event && !own.some(({ uuid }) => uuid === props.eventId) ? [...own, props.event] : own
})
const head = computed(() => deskTitleOf({ items: items.value, detail: detail.value, events: events.value }, now.value))
const name = computed(() => (isRequest.value ? `${head.value.verb} ${head.value.name}`.trim() : props.kind))
const startedAt = computed(() => (isRequest.value ? head.value.startedAt : (props.event?.timestamp ?? 0)))

// ---- the open section ----
const opened = computed(() => items.value.find((item) => item.id === props.eventId && item.type))
const ownSection = computed(() => sectionOfType(opened.value?.type ?? props.event?.type ?? ''))
const current = computed(() => {
  const has = (id: unknown) => sections.value.some((section) => section.id === id)
  if (has(route.query.section)) return String(route.query.section)
  const ofView = sectionOfView(route.query.view)
  if (has(ofView)) return String(ofView)
  return has(ownSection.value) ? ownSection.value : (sections.value[0]?.id ?? '')
})
const section = computed(() => sections.value.find(({ id }) => id === current.value))
const isEventOpen = computed(() => current.value === ownSection.value)

const targetOf = ({ id, events }: DeskSection) => {
  if (id === ownSection.value) return { path: route.path }
  // A log line is one of many: the list of them opens, not the first.
  const first = id === 'logs' ? undefined : (events.find((item) => item.is_error) ?? events[0])
  if (first?.type) return eventLink({ type: first.type, uuid: first.id } as never)
  return { path: route.path, query: { section: id } }
}
// Not a step in the history: Back leads out of the request. Shown by itself
// beside the list, the event has no address yet.
const go = (to: RouteLocationRaw) => router[pane && !pane.isAddressed.value ? 'push' : 'replace'](to)
const open = (id: string) => {
  const next = sections.value.find((s) => s.id === id)
  if (next) go(targetOf(next))
}
const openView = (view: string) => go({ path: route.path, query: { section: 'trace', view } })
// A list of traces marks the request by its trace, whichever part of it is open.
watch(
  [items, traceIds],
  ([own, [trace]]) => trace && pane?.belong?.(own.flatMap(({ id, type }) => (type ? [id] : [])), trace),
  { immediate: true }
)
useSectionKeys(pane?.name)

const PANEL = `request-${useId()}`
const tabs = computed(() => sections.value.map(({ id, label, count, failed }) => ({ id, label, count, failed })))

// ---- what stands in it ----
const markers = computed(() => (detail.value ? markersOf(items.value, detail.value) : []))
const moments = computed(() => momentsOf(items.value, detail.value, markers.value))
const spans = computed(() => (detail.value ? spansOf(detail.value) : undefined))
const spanIds = computed(() => new Set(detail.value ? spansWithRoot(detail.value).map((s) => s.span_id) : []))
const others = computed(() => {
  const events = section.value?.events ?? []
  if (current.value === 'logs' || events.length < (isEventOpen.value ? 2 : 1)) return []
  const ids = new Set(events.map(({ id }) => id))
  return moments.value.filter(({ event }) => event && ids.has(event.id))
})

const { sections: around } = useSameRequestSections(request)
const nearby = computed(() => around.value.find(({ id }) => id === 'same-time'))
// Beside the event: alone, what was close to it in time; of a request, its own story.
const extra = computed<EventSection[]>(() => {
  if (!isRequest.value) return around.value
  if (ownSection.value !== 'error' || moments.value.length < 2) return []
  return [
    {
      // In the place of the short trace: the section Trace has all of it.
      id: 'trace',
      label: 'Before the error',
      component: MomentsCard,
      props: { moments: moments.value, id: props.eventId, before: 'Before the error' },
      place: 'side',
      before: 'where'
    }
  ]
})
</script>

<template>
  <PageFrame
    :title="name"
    :title-hint="isRequest ? head.fullName : (traceId ?? eventId)"
    :toolbar="isRequest || hasEventTabs(event?.type)"
  >
    <template #title>
      <div class="request-desk__facts">
        <template v-if="isRequest">
          <EventTag
            v-if="head.isRunning"
            tone="info"
            class="request-desk__running"
          >
            <IconSvg
              name="running"
              size="xs"
            />running
          </EventTag>
          <EventTag
            v-else-if="head.state"
            :tone="head.state.tone"
          >
            {{ head.state.text }}
          </EventTag>
          <span>{{ head.duration }}{{ head.isRunning ? ' so far' : '' }}</span>
        </template>
        <time
          v-if="startedAt"
          :title="clockHint(startedAt)"
        >{{ clock(startedAt) }}</time>
        <span
          v-if="isRequest && head.services"
          class="request-desk__services"
          :title="head.services"
        >{{ head.services }}</span>
      </div>
    </template>
    <template
      v-if="!isMissing && (isRequest || !traceId)"
      #controls
    >
      <EventControls
        :event-id="(eventId as never)"
        :list="list"
        :link-only="isRequest && !isEventOpen"
      />
    </template>

    <SkeletonLoader
      v-if="!isKnown && (event || isRequest || traceId)"
      variant="event-detail"
    />

    <template v-else-if="isRequest && section">
      <HeaderToolbarPortal>
        <Tabs
          :tabs="tabs"
          :current="current"
          label="All of this request"
          :panel-id="PANEL"
          test-prefix="desk-section-"
          @select="open"
        />
      </HeaderToolbarPortal>

      <div
        :id="PANEL"
        class="request-desk"
        role="tabpanel"
        :aria-labelledby="tabIdOf(PANEL, current)"
        :data-section="current"
      >
        <StatusPanel
          v-if="traceError"
          class="request-desk__part"
          tone="error"
          compact
          title="Could not load the trace of this request"
          :text="traceError"
          action-label="Try again"
          @action="request.reload"
        />
        <!-- Or a failed request would read as one without an error. -->
        <StatusPanel
          v-else-if="eventsError"
          class="request-desk__part"
          tone="error"
          compact
          title="Could not load the errors, logs and other events of this request"
          :text="eventsError"
          action-label="Try again"
          data-test="desk-events-error"
          @action="request.reload"
        />

        <div
          v-if="current === 'overview'"
          class="request-desk__part"
        >
          <RequestTimeline
            v-if="detail"
            :detail="detail"
            :markers="markers"
          />
          <SectionCard
            v-else
            title="By time"
          >
            <MomentList :moments="moments" />
          </SectionCard>
          <component
            :is="nearby.component"
            v-if="nearby"
            v-bind="nearby.props"
          />
        </div>
        <div
          v-else-if="current === 'trace' && detail"
          class="request-desk__part"
        >
          <RequestTrace
            :detail="detail"
            :view="String(route.query.view ?? '')"
            @section="open"
            @view="openView"
          />
        </div>
        <div
          v-else-if="spans && current in spans"
          class="request-desk__part"
        >
          <SpanList
            :key="current"
            :spans="spans[current as SpanSectionId]"
          />
        </div>

        <div
          v-if="others.length"
          class="request-desk__part"
        >
          <SectionCard
            class="request-desk__others"
            :title="`${section.label}, ${others.length} in this request`"
          >
            <MomentList
              :moments="others"
              :current-id="eventId"
            />
          </SectionCard>
        </div>
        <template v-if="isEventOpen">
          <RequestEvent
            v-if="event"
            :key="event.type"
            :event="event"
            :extra="extra"
          />
          <slot v-else />
        </template>
        <div
          v-if="current === 'logs'"
          class="request-desk__part"
        >
          <TraceRelatedLogs
            :key="section.count"
            :trace-id="traceIds[0]"
            :span-ids="spanIds"
          />
        </div>
      </div>
    </template>

    <StatusPanel
      v-else-if="isTraceMissing"
      title="Trace not found"
      text="This trace is not stored: it may have been deleted, or the link is wrong."
      action-label="Back to the list"
      action-icon="arrow-left"
      :action-to="list"
      data-test="trace-not-found"
    />
    <StatusPanel
      v-else-if="traceId"
      tone="error"
      title="Could not load the trace"
      :text="traceError"
      action-label="Try again"
      @action="request.reload"
    />
    <EventPageMapper
      v-else-if="event"
      :event="event"
      :extra="extra"
    />
    <slot v-else />
  </PageFrame>
</template>

<style lang="scss" scoped>
// Parts of the head itself: the names of the services give way first, then the
// name of the request; its state and time stay whole.
.request-desk__facts {
  display: contents;
  color: var(--text-2);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  > * {
    flex: none;
  }

  > .request-desk__services {
    flex: 0 1000 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.request-desk__running {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.request-desk__part {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  padding: 16px 18px 0;

  &:last-child {
    padding-bottom: 28px;
  }
}

.request-desk__others {
  // Holds the hidden words of the rows: outside they would stretch the page.
  position: relative;
  max-height: 260px;
  overflow-y: auto;
}

// A narrow pane: a line of its own under the name and the buttons.
.desk-sheet__head--narrow .request-desk__facts {
  display: flex;
  gap: 12px;
  align-items: center;
  order: 1;
  width: 100%;
  padding-bottom: 8px;
}

@media (max-width: 700px) {
  .desk-sheet__head--narrow .request-desk__facts {
    padding: 0 8px 8px;
  }

  .request-desk__part {
    padding: 14px 12px 0;
  }
}
</style>
