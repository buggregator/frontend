<script lang="ts" setup>
import { refDebounced } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  FeedControls,
  PageFrame,
  SetupGuide
} from '@/widgets/ui'
import { FeedBar } from '@/widgets/ui/feed-bar'
import { FeedOlder } from '@/widgets/ui/feed-older'
import {
  ALL_CHANNELS,
  BroadcastChannelList,
  BroadcastEventDetail,
  BroadcastEventRow,
  useBroadcastConsole,
  type BroadcastEvent
} from '@/entities/broadcast'
import { PAGES_SETTINGS } from '@/shared/constants'
import { withDays } from '@/shared/lib/formats/day-label'
import { useToday } from '@/shared/lib/formats/use-today'
import { usePageSide } from '@/shared/lib/shell'
import { useEvents, useKindList } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import {
  PageSide,
  SegmentedControl,
  SkeletonLoader,
  StatusPanel,
  type SegmentedOption
} from '@/shared/ui'
import { DayLine } from '@/shared/ui/day-line'

// The broadcast type's page: the channel console (#6614, design #6598 B).
// Channels on the left, the events of the picked one on the right; an event
// unfolds in place with what changed since the previous one of its name.

const TYPE = EventTypes.Broadcast
// The channels stand beside the page, in a shell that has the place.
const { isOn: isSideOn } = usePageSide('list')
const TITLE = PAGES_SETTINGS[TYPE].title
const ORDER_OPTIONS: SegmentedOption<'newest' | 'oldest'>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' }
]

const route = useRoute()
const router = useRouter()
const { events } = useEvents()
const { searchQuery, keptIds } = storeToRefs(useEventsStore())
const { items, load, hasOlder, loadOlder } = useKindList(() => TYPE)
const listState = computed(() => load.value.state)
const listError = computed(() => load.value.error)

// An event a link opened that the loaded list does not have (older than the
// list, or another period): fetched by uuid and kept here.
const fetched = ref<BroadcastEvent[]>([])
const all = computed(() => {
  const list = items.value as BroadcastEvent[]
  const known = new Set(list.map((e) => e.uuid))
  return [...list, ...fetched.value.filter((e) => !known.has(e.uuid))]
})
// The pause keeps the events that were on screen.
const shown = computed(() => {
  if (!keptIds.value) return all.value
  const kept = new Set(keptIds.value)
  return all.value.filter((e) => kept.has(e.uuid))
})

const query = refDebounced(searchQuery, 150)
const consoleState = useBroadcastConsole(shown, query)
const {
  selectedId,
  selected,
  selectedRowId,
  isAll,
  hasSelection,
  channelFilter,
  order,
  expandedId,
  channels,
  visibleChannels,
  stream,
  select,
  toggle,
  openEvent,
  comparedChannel,
  previousOf
} = consoleState

const view = computed(() => {
  if (listState.value === 'loading' && !all.value.length) return 'loading'
  if (listState.value === 'error' && !all.value.length) return 'error'
  if (!all.value.length) return 'empty'
  return 'console'
})

// ---- the URL: ?channel= keeps the pick, ?event= opens one event --------------
const pendingEvent = ref(typeof route.query.event === 'string' ? route.query.event : '')
selectedId.value = typeof route.query.channel === 'string' ? route.query.channel : ALL_CHANNELS

const missingEvent = ref('')
let fetching = ''
const fetchPending = async (uuid: string) => {
  fetching = uuid
  let found: BroadcastEvent | null = null
  try {
    const got = await events.getItem(uuid)
    if (got?.type === TYPE) found = got as BroadcastEvent
  } catch {
    // a failed load reads as not found
  }
  if (pendingEvent.value !== uuid) return
  if (found) fetched.value = [...fetched.value, found]
  else {
    missingEvent.value = uuid
    pendingEvent.value = ''
  }
}
const tryOpenPending = () => {
  const uuid = pendingEvent.value
  if (!uuid) return
  if (openEvent(uuid)) {
    pendingEvent.value = ''
    return
  }
  // not among the loaded events once the list is in: ask the server
  if (listState.value !== 'loading' && fetching !== uuid) fetchPending(uuid)
}
watch([all, listState], tryOpenPending, { immediate: true })

watch(selectedId, (id) => {
  const channel = id ?? undefined
  if (route.query.channel === channel && !route.query.event) return
  router.replace({ query: { ...route.query, channel, event: undefined } })
})

const pick = (id: string | null) => {
  pendingEvent.value = ''
  missingEvent.value = ''
  select(id)
}

const today = useToday()
const rows = computed(() =>
  withDays(stream.value, ({ uuid }) => uuid, ({ timestamp }) => new Date(timestamp * 1000 || NaN), today())
)

// ---- the stream ---------------------------------------------------------------
const streamTitle = computed(() => (isAll.value ? 'All channels' : (selected.value?.id ?? '')))
const streamNote = computed(() => {
  const n = stream.value.length
  const count = `${n} event${n === 1 ? '' : 's'}`
  if (isAll.value) return `${count}, ${channels.value.length} channel${channels.value.length === 1 ? '' : 's'}`
  const ch = selected.value
  if (!ch) return count
  const excluded = stream.value.filter((e) => e.payload.socket_id).length
  const parts: string[] = [ch.kind, count]
  if (ch.channels.length > 1) parts.push(`${ch.channels.length} channels`)
  if (excluded) parts.push(`${excluded} sent with toOthers`)
  return parts.join(', ')
})

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const pickText = computed(
  () =>
    `${plural(channels.value.length, 'channel')} got ${plural(shown.value.length, 'event')}. ` +
    'Pick one to see its events in order, each with what changed since the previous one of its name.'
)

const detailId = (uuid: string) => `bc-detail-${uuid}`

// Esc folds the open event back and returns the focus to its row. Not an Esc
// a field or a dialog already took (search, filter, shortcuts overlay).
const TEXT_FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
const onKey = async (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !expandedId.value) return
  const target = e.target as HTMLElement | null
  if (target && (TEXT_FIELDS.has(target.tagName) || target.isContentEditable)) return
  const id = expandedId.value
  expandedId.value = null
  await nextTick()
  document.querySelector<HTMLElement>(`[aria-controls="${detailId(id)}"]`)?.focus()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const count = computed(() =>
  shown.value.length ? { shown: shown.value.length, total: shown.value.length } : null
)
</script>

<template>
  <PageFrame
    :title="TITLE"
    :count="count"
  >
    <template #controls>
      <FeedControls
        :type="TYPE"
        :title="TITLE"
      />
    </template>

    <FeedBar />

    <div
      class="bc-page"
      :data-view="view"
    >
      <SkeletonLoader
        v-if="view === 'loading'"
        variant="card"
        :rows="6"
        aria-label="Loading broadcasts"
      />

      <StatusPanel
        v-else-if="view === 'error'"
        tone="error"
        title="Could not load broadcasts"
        :text="listError"
        action-label="Try again"
        @action="events.getAll()"
      />

      <!-- No broadcast yet: how to send the first one, like every section. -->
      <SetupGuide
        v-else-if="view === 'empty'"
        section-id="broadcast"
        :section-title="TITLE"
      />

      <template v-else>
        <StatusPanel
          v-if="listState === 'error'"
          tone="error"
          compact
          title="Could not load broadcasts"
          :text="listError"
          action-label="Try again"
          @action="events.getAll()"
        />

        <p
          v-if="missingEvent"
          class="bc-page__missing"
          role="status"
          data-test="bc-event-missing"
        >
          Event {{ missingEvent }} not found among the broadcasts: deleted, or not a broadcast.
        </p>

        <div
          class="bc-page__console"
          :class="{ 'bc-page__console--alone': isSideOn }"
        >
          <PageSide>
            <BroadcastChannelList
              v-model:filter="channelFilter"
              class="bc-page__channels"
              :channels="visibleChannels"
              :selected-id="selectedRowId"
              :total-events="shown.length"
              :total-channels="channels.length"
              @select="pick"
            />
          </PageSide>

          <section
            class="bc-page__stream"
            aria-label="Events"
          >
            <StatusPanel
              v-if="!hasSelection"
              title="Pick a channel"
              :text="pickText"
              action-label="Show all channels"
              data-test="bc-no-channel"
              @action="pick(ALL_CHANNELS)"
            />

            <template v-else>
              <div class="bc-page__toolbar">
                <span class="bc-page__stream-title">{{ streamTitle }}</span>
                <span class="bc-page__muted">{{ streamNote }}</span>
                <span class="bc-page__spacer" />
                <SegmentedControl
                  v-model="order"
                  :options="ORDER_OPTIONS"
                  label="Order"
                  size="sm"
                />
              </div>

              <div
                class="bc-page__rows"
                data-test="bc-rows"
              >
                <div
                  class="bc-page__row-head"
                  aria-hidden="true"
                >
                  <span>Time</span><span>Event</span><span>Channel</span><span>Data</span><span>Size</span>
                </div>
                <template
                  v-for="{ key, item: e, day } in rows"
                  :key="key"
                >
                  <DayLine
                    v-if="!e"
                    class="bc-page__day"
                    :day="day"
                  />
                  <BroadcastEventRow
                    v-else
                    :event="e"
                    :expanded="expandedId === e.uuid"
                    :controls="detailId(e.uuid)"
                    @toggle="toggle(e.uuid)"
                  />
                  <BroadcastEventDetail
                    v-if="e && expandedId === e.uuid"
                    :id="detailId(e.uuid)"
                    :event="e"
                    :previous="previousOf(e)"
                    :channel="comparedChannel(e)"
                  />
                </template>
                <StatusPanel
                  v-if="!stream.length"
                  compact
                  :title="`No event here matches “${query.trim()}”`"
                  data-test="bc-no-match"
                />
                <!-- By the button only: a channel may have few of them. -->
                <FeedOlder
                  v-if="hasOlder"
                  is-narrowed
                  @load="loadOlder"
                />
              </div>
            </template>
          </section>
        </div>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
.bc-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  color: var(--text);
  container: broadcast / inline-size;
}

.bc-page__console {
  display: grid;
  flex: 1;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 14px;
  min-height: 0;
  padding: 14px;
}

// Only the events are left in it.
.bc-page__console--alone {
  grid-template-columns: minmax(0, 1fr);
}

.desk-side .bc-page__channels {
  padding: 4px 4px 8px 12px;
}

.bc-page__missing {
  padding: 8px 14px;
  border-bottom: 1px solid var(--edge);
  color: var(--text-2);
  font-size: 12.5px;
}

// As tall as its events, and no taller than the window: then they scroll.
.bc-page__stream {
  display: flex;
  flex-direction: column;
  align-self: start;
  min-width: 0;
  max-height: 100%;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
}

.bc-page__toolbar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
  min-height: 40px;
  padding: 5px 6px 5px 14px;
  border-bottom: 1px solid var(--edge);
  font-size: 12.5px;
}

.bc-page__stream-title {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.bc-page__spacer {
  flex: 1;
}

.bc-page__muted {
  color: var(--text-3);
}

.bc-page__rows {
  // Text for screen readers stays inside what scrolls.
  position: relative;
  min-height: 0;
  overflow-y: auto;
}

.bc-page__day {
  padding-inline: 14px;
}

.bc-page__row-head {
  position: sticky;
  z-index: 1;
  top: 0;
  display: grid;
  grid-template-columns: 92px minmax(110px, 0.8fr) minmax(130px, 1.1fr) minmax(0, 1.5fr) 66px;
  gap: 0 12px;
  align-items: center;
  min-height: 32px;
  padding: 0 14px;
  background: var(--card);
  color: var(--text-3);
  font-size: 12px;

  span:last-child {
    text-align: right;
  }
}

@container broadcast (max-width: 760px) {
  .bc-page__console {
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    padding: 10px;
  }

  .bc-page__row-head {
    display: none;
  }
}
</style>
