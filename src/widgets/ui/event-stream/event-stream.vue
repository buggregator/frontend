<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useOpenedErrors } from '@/entities/sentry'
import { PAGE_TYPES } from '@/shared/constants'
import { eventLink } from '@/shared/lib/event-link'
import { useFeedFiltersRoute } from '@/shared/lib/feed-filters'
import { dayLabels } from '@/shared/lib/formats/day-label'
import { useToday } from '@/shared/lib/formats/use-today'
import { usePane, usePaneTitle } from '@/shared/lib/shell'
import { useEventActions } from '@/shared/lib/use-event-actions'
import { useEvents } from '@/shared/lib/use-events'
import { useKeyboardNav } from '@/shared/lib/use-keyboard-nav'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import type { EventId } from '@/shared/types'
import { StatusPanel } from '@/shared/ui'
import { FeedEmpty, useFeedEvents, type FeedProps } from '../layout-preview-events'
import { unopenedError } from './fold-lines'
import { groupEvents } from './group-events'
import { hasHead, isWaiting, SILENCE_SECONDS } from './group-head'
import NewEventsBar from './new-events-bar.vue'
import StreamGroup from './stream-group.vue'
import type { StreamGroup as Group, StreamLine } from './types'
import { useFollowNewest } from './use-follow-newest'
import { useHeldEvents } from './use-held-events'
import { useKeepInSight } from './use-keep-in-sight'
import { usePendingNavigation } from './use-pending-navigation'
import { useReveal } from './use-reveal'
import { useSeconds } from './use-seconds'
import { useStreamKeys } from './use-stream-keys'
import { useStreamNews } from './use-stream-news'
import { useStreamPane } from './use-stream-pane'
import { useStreamPrefs } from './use-stream-prefs'
import { useTraceHeads } from './use-trace-heads'

// The events as rows, grouped by the request they belong to (look Desk, design
// #12460). It takes what LayoutPreviewEvents takes and stands in its place;
// what is opened from it a shell shows beside it (`useStreamPane`).
const FeedFilterHiddenNote = defineAsyncComponent(
  () => import('../feed-bar/feed-filter-hidden-note.vue')
)

const FeedOlder = defineAsyncComponent(() => import('../feed-older').then((m) => m.FeedOlder))

const props = withDefaults(defineProps<FeedProps>(), {
  title: '',
  filter: undefined,
  filterEmpty: undefined
})
const emit = defineEmits<{ 'clear-filter': []; count: [shown: number, total: number] }>()

const router = useRouter()
const pane = usePane()
const eventsStore = useEventsStore()
const settingsStore = useSettingsStore()
const { events, lockedIds } = useEvents()
const { listFor, keptIds, newWhilePaused, filters: feedFilters } = storeToRefs(eventsStore)
const { load, older, pageTitle, stickyEvents, visibleEvents, total, debouncedSearch } = useFeedEvents(props)
const { follow } = useStreamPrefs()
const { isOpened } = useOpenedErrors()
useFeedFiltersRoute()
usePaneTitle(pageTitle)

watch(
  () => [visibleEvents.value.length + stickyEvents.value.length, total.value] as const,
  ([shown, all]) => emit('count', shown, Math.max(shown, all)),
  { immediate: true }
)

// ---- the list stands still while somebody reads it ----
const isScrolled = ref(false)
const hasFocus = ref(false)
const isReading = computed(() => !follow.value && (isScrolled.value || hasFocus.value))
// The same array while nothing of it changed: another question is another list,
// what it brings is no news.
const asked = computed<unknown[]>((before) => {
  const now = [listFor.value, props.type, props.favoritesOnly, debouncedSearch.value, props.filter]
  return before && now.every((part, i) => part === before[i]) ? before : now
})
const isOlder = (id: string) => eventsStore.olderIds.has(id as EventId)
const { shown, held, release } = useHeldEvents(visibleEvents, isReading, asked, isOlder)
watch(follow, (on) => on && release())

// ---- groups ----
const isFlat = computed(() => props.type !== PAGE_TYPES.ALL_EVENT_TYPES)
// Another project, period or filter is another list: a request begins there with
// the first of its events that list has.
const since = computed(() => {
  void listFor.value
  return new Map<string, number>()
})
const groups = computed(() => groupEvents(shown.value, { byTrace: !isFlat.value, since: since.value }))
const stickyGroups = computed(() => groupEvents(stickyEvents.value, { byTrace: false, isOrdered: true }))
const heads = useTraceHeads(groups)
const headOf = ({ traceId }: Group) => (traceId ? heads.get(traceId) : undefined)

// An older server does not say whether the root is there: any stored trace ends it.
const isOver = (trace?: { has_root?: boolean }) => !!trace && trace.has_root !== false
const isRunning = (group: Group, now: number) =>
  !isFlat.value && !isOver(headOf(group)) && hasHead(group, headOf(group)) && isWaiting(group, now)
const now = useSeconds(
  (at) => groups.value.some((group) => isRunning(group, at)),
  computed(() => [groups.value, ...heads.values()])
)
// The others get a time that stands still, so they are not drawn each second.
const timeFor = (group: Group) => (isRunning(group, now.value) ? now.value : group.lastAt + SILENCE_SECONDS)

const keys = computed(() => groups.value.map(({ key }) => key))
const { scroller, range, padTop, padBottom, scrollToKey } = useVirtualFeed(keys, { estimate: 90 })
const rendered = computed(() => groups.value.slice(range.value.start, range.value.end))
watch(scroller, (el) => {
  if (!el) isScrolled.value = hasFocus.value = false
})

const isOnScreen = (id: string) => {
  const row = document.getElementById(id)?.getBoundingClientRect()
  const list = scroller.value?.getBoundingClientRect()
  return !!row && !!list && row.bottom > list.top && row.top < list.bottom
}

// A row shows only the clock: where the day changes, a line says it.
const today = useToday()
const days = computed(() => {
  const labels = dayLabels(groups.value.map(({ startedAt }) => new Date(startedAt * 1000 || NaN)), today())
  return new Map(groups.value.map(({ key }, i) => [key, labels[i]]))
})

const favorites = computed(() => new Set(lockedIds.items.value))

const showNew = async () => {
  if (keptIds.value) eventsStore.resume()
  release()
  await nextTick()
  if (scroller.value) scroller.value.scrollTop = 0
}

// ---- keys ----
const lines = computed(() => {
  const map = new Map<string, { line: StreamLine; key?: string }>()
  for (const { lines: own } of stickyGroups.value) own.forEach((line) => map.set(line.id, { line }))
  for (const { key, lines: own } of groups.value) own.forEach((line) => map.set(line.id, { line, key }))
  return map
})
const lineIds = computed(() => [...lines.value.keys()])
const { remove, toggleFavorite, toggleSticky, copyPayload } = useEventActions()
const targetOf = (id: string) => lines.value.get(id)?.line.target
// What a click on the row opens.
const opens = (line: StreamLine) => unopenedError(line, isOpened) ?? line.target
const open = (line?: StreamLine) => line && router.push(eventLink(opens(line)))
const removeLine = (line?: StreamLine) => line && remove(line.events.map(({ uuid }) => uuid))

const onTarget = (id: string, act: (uuid: string) => unknown) => {
  const target = targetOf(id)
  if (target) act(target.uuid)
}

const { reveal, revealAtOnce } = useReveal(async (id) => {
  const key = lines.value.get(id)?.key
  if (key) await scrollToKey(key, 'auto')
})
const { focusedId, focusOn, select, step } = useKeyboardNav(lineIds, {
  ownsKey: pane?.ownsKey,
  scrollToId: revealAtOnce,
  onOpen: (id) => open(lines.value.get(id)?.line),
  onDelete: (id) => removeLine(lines.value.get(id)?.line),
  onLock: (id) => onTarget(id, toggleFavorite),
  onSticky: (id) => onTarget(id, toggleSticky),
  onCopyPayload: (id) => copyPayload(targetOf(id))
})

const nextError = () => {
  const all = [...lines.value.values()]
  const at = focusedId.value ? lineIds.value.indexOf(focusedId.value) : -1
  const next = [...all.slice(at + 1), ...all.slice(0, at + 1)].find(
    ({ line }) => unopenedError(line, isOpened)
  )
  if (!next) return
  focusOn(next.line.id)
  open(next.line)
}
useStreamKeys({ nextError, showNew })

// ---- beside the open event ----
const isLoading = computed(() => load.value.state === 'loading')
const isReady = computed(() => load.value.state === 'ready')
const headKey = computed(() => {
  const id = pane?.isWhole?.value && !isFlat.value ? pane.openId.value : undefined
  const group = id && groups.value.find(({ events }) => events.some(({ uuid }) => uuid === id))
  return group && hasHead(group, headOf(group)) ? group.key : undefined
})
const { openId, openLine, isBeside } = useStreamPane({ rows: lines, opens, reveal, headKey, isLoading, held: () => held.value.length, focusedId, select, focusOn, step })

// Older than the list goes, by a link or after a reload.
watch(
  () => (isReady.value && !openLine.value ? openId.value : undefined),
  async (id) => {
    if (!id || eventsStore.has(id as EventId)) return
    const event = await events.getItem(id as EventId).catch(() => null)
    if (event) (await import('@/shared/lib/use-events/kind-load')).keepOpened(eventsStore, event)
  },
  { immediate: true }
)

useKeepInSight(scroller, () => openLine.value?.id)
// Older ones come in above an open event that stood at the end by itself.
watch(
  () => eventsStore.kind?.isLoadingOlder,
  async (is) => {
    const id = openLine.value?.id
    if (is || !id || !isOnScreen(id)) return
    await nextTick()
    if (!isOnScreen(id)) reveal(id)
  }
)
useFollowNewest({
  groups,
  asked,
  isReady,
  isOlder,
  isBlocked: usePendingNavigation(),
  show: (line) => {
    if (!isBeside.value) return
    // Not a step in the history of the browser: they may come by the second.
    router.replace(eventLink(opens(line)))
    reveal(line.id)
  }
})
const { fresh, note } = useStreamNews({ events: visibleEvents, asked, isReady, isOlder, openLine })
</script>

<template>
  <div class="event-stream">
    <FeedFilterHiddenNote
      v-if="feedFilters.length"
      :type="type"
    />
    <!-- Above the rows: live events keep coming after a failed load. -->
    <StatusPanel
      v-if="load.state === 'error'"
      tone="error"
      :compact="groups.length > 0"
      title="Could not load events"
      :text="load.error"
      action-label="Try again"
      @action="events.getAll()"
    />
    <p
      class="sr-only"
      aria-live="polite"
    >
      {{ held.length ? '' : note }}
    </p>

    <p
      v-if="keptIds"
      class="event-stream__paused"
      role="status"
      data-test="stream-paused"
    >
      <span><b>Paused.</b> {{ newWhilePaused + held.length }} new came in the meantime.</span>
      <button
        type="button"
        class="event-stream__link"
        @click="showNew"
      >
        Go on and show them
      </button>
    </p>
    <NewEventsBar
      v-else-if="held.length"
      :events="held"
      @show="showNew"
    />

    <section
      v-if="stickyGroups.length"
      class="event-stream__sticky"
      :aria-label="`Kept on top, ${stickyGroups.length} of ${settingsStore.stickyLimit}`"
      data-test="sticky-events"
    >
      <StreamGroup
        v-for="group in stickyGroups"
        :key="group.key"
        :group="group"
        :now="0"
        :open-id="openId"
        :focused-id="focusedId"
        :fresh="fresh"
        :favorites="favorites"
        is-flat
        @remove="removeLine"
        @favorite="toggleFavorite($event.target.uuid)"
      />
    </section>

    <div
      v-if="groups.length"
      ref="scroller"
      class="event-stream__scroll"
      role="group"
      :aria-label="`${title || 'Stream'}, ${shown.length} events`"
      @scroll.passive="isScrolled = ($event.target as HTMLElement).scrollTop > 0"
      @focusin="hasFocus = true"
      @focusout="hasFocus = false"
    >
      <div
        class="event-stream__list"
        :style="{ paddingTop: `${padTop}px`, paddingBottom: `${padBottom}px` }"
      >
        <StreamGroup
          v-for="group in rendered"
          :id="group.key"
          :key="group.key"
          data-virtual-item
          :group="group"
          :trace="headOf(group)"
          :is-head-open="group.key === headKey"
          :day="days.get(group.key)"
          :now="timeFor(group)"
          :open-id="openId"
          :focused-id="focusedId"
          :fresh="fresh"
          :favorites="favorites"
          :is-flat="isFlat"
          @remove="removeLine"
          @favorite="toggleFavorite($event.target.uuid)"
        />
      </div>
      <FeedOlder
        v-if="older"
        v-bind="older"
        :root="scroller"
      />
    </div>
    <FeedEmpty
      v-else-if="load.state !== 'error'"
      v-bind="props"
      :search="debouncedSearch"
      :has-sticky="stickyGroups.length > 0"
      skeleton="rows"
      @clear-filter="emit('clear-filter')"
    >
      <template
        v-if="$slots.empty"
        #empty
      >
        <slot name="empty" />
      </template>
    </FeedEmpty>
    <FeedOlder
      v-if="older && !groups.length"
      v-bind="older"
    />
  </div>
</template>

<style lang="scss" scoped>
.event-stream {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
}

.event-stream__scroll {
  position: relative;
  flex: 1;
  min-height: 0;
  // Room for the dot of a new row and for the ring of the focus.
  padding: 0 4px 0 8px;
  overflow-y: auto;
  // useVirtualFeed keeps the first visible group in place itself.
  overflow-anchor: none;
}

.event-stream__sticky {
  flex: none;
  max-height: 50%;
  padding: 0 4px 0 8px;
  overflow-y: auto;
  border-bottom: 2px solid var(--focus);
}

.event-stream__paused {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 4px 12px;
  justify-content: space-between;
  margin: 6px 8px;
  padding: 6px 12px;
  border-radius: 8px;
  background: var(--warn-bg);
  color: var(--text);
  font-size: 12.5px;
}

.event-stream__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}
</style>
