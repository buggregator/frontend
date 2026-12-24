<script lang="ts" setup>
import { refDebounced } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { PAGE_TYPES, PAGES_SETTINGS } from '@/shared/constants'
import { copyTextToClipboard, copyBlobToClipboard } from '@/shared/lib/clipboard'
import { facetLabel, useFeedFiltersRoute } from '@/shared/lib/feed-filters'
import { usePane, usePaneList, usePaneTitle } from '@/shared/lib/shell'
import { useKeyHints } from '@/shared/lib/shortcuts'
import { toBlob } from '@/shared/lib/snapshot'
import { UNFAVORITED_STICKY, useStickyEvents } from '@/shared/lib/sticky-events'
import { useEvents } from '@/shared/lib/use-events'
import { useKeyboardNav, showToast, screenshotingEventId } from '@/shared/lib/use-keyboard-nav'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { DEFAULT_PERIOD, useEventsStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, type PageEventTypes, type ServerEvent, RouteName } from '@/shared/types'
import { EventTile, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { EventCardMapper } from '../event-card-mapper'
import { KeyHintBar } from '../key-hint-bar'
import { NoEventsYet, hasSetupHelp } from '../setup-guide'

// Its own chunk: the first load does not grow with it. The filters
// themselves are in the page header (row 2).
const FeedFilterHiddenNote = defineAsyncComponent(
  () => import('../feed-bar/feed-filter-hidden-note.vue')
)

type Props = {
  title?: string
  type: PageEventTypes
  favoritesOnly?: boolean
  // A page's own narrowing on top of the type (Sentry exceptions: the level).
  filter?: (event: ServerEvent<unknown>) => boolean
  // What the page says when its filter hides every event, instead of the
  // setup welcome; its action clears the filter (emits `clear-filter`).
  filterEmpty?: { title: string; text?: string; action: string }
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  favoritesOnly: false,
  filter: undefined,
  filterEmpty: undefined
})

// count: the cards on the page, and how many there are without the search and
// the page's filter.
const emit = defineEmits<{ 'clear-filter': []; count: [shown: number, total: number] }>()

const { events, lockedIds } = useEvents()
const eventsStore = useEventsStore()
const settingsStore = useSettingsStore()
const {
  searchQuery,
  listState,
  listError,
  keptIds,
  filters: feedFilters,
  period
} = storeToRefs(eventsStore)

const allEvents = computed(() => {
  if (props.type === PAGE_TYPES.ALL_EVENT_TYPES) {
    return events.items.value
  }
  return events.items.value.filter(({ type }) => type === props.type)
})

// Sticky events (frontend#415) of this page's type, in the order made sticky:
// in their own block above the feed, not repeated in it. Search, pause and
// page filters do not hide them: they are kept in sight on purpose.
const sticky = useStickyEvents()
const stickyEvents = computed(() => {
  const byId = new Map(allEvents.value.map((e) => [e.uuid, e]))
  return sticky.stickyIds.value
    .map((id) => byId.get(id))
    .filter((e): e is ServerEvent<unknown> => !!e)
})
const stickyIdSet = computed(() => new Set(stickyEvents.value.map(({ uuid }) => uuid)))

const pauseFilteredEvents = computed(() => {
  const feed = allEvents.value.filter(({ uuid }) => !stickyIdSet.value.has(uuid))
  if (!keptIds.value) {
    return feed
  }

  const kept = new Set(keptIds.value)
  return feed.filter(({ uuid }) => kept.has(uuid))
})


// Feed filters (frontend#225) are mirrored in the page address.
useFeedFiltersRoute()

const feedFiltersText = computed(() =>
  feedFilters.value.map((f) => `${facetLabel(f.key)} ${f.not ? '≠' : '='} ${f.value}`).join(' · ')
)
const debouncedSearch = refDebounced(searchQuery, 150)

const visibleEvents = computed(() => {
  let result = pauseFilteredEvents.value

  // Favorites mode: show only pinned events (across all types)
  if (props.favoritesOnly) {
    const allEvts = events.items.value
    result = allEvts.filter(
      (e) => lockedIds.items.value.includes(e.uuid) && !stickyIdSet.value.has(e.uuid)
    )
  }

  if (props.filter) {
    result = result.filter(props.filter)
  }

  const query = debouncedSearch.value.toLowerCase().trim()
  if (!query) {
    return result
  }

  return result.filter((event) => {
    if (event.searchable_text) {
      return event.searchable_text.toLowerCase().includes(query)
    }
    return JSON.stringify(event.payload).toLowerCase().includes(query)
  })
})

const total = computed(() =>
  props.favoritesOnly
    ? events.items.value.filter(({ uuid }) => lockedIds.items.value.includes(uuid)).length
    : pauseFilteredEvents.value.length + stickyEvents.value.length
)
watch(
  () => [visibleEvents.value.length + stickyEvents.value.length, total.value] as const,
  ([shown, all]) => emit('count', shown, Math.max(shown, all)),
  { immediate: true }
)

const { showHintBar } = useKeyHints()

const recentEventIds = ref(new Set<string>())
// Said by screen readers instead of the feed itself being a live region: the
// virtual feed mounts cards while scrolling, which would be read out too.
const newEventsNote = ref('')

watch(
  () => events.items.value.length,
  (newLen, oldLen) => {
    if (newLen > oldLen) {
      const newIds = events.items.value.slice(0, newLen - oldLen).map((e) => e.uuid)
      newIds.forEach((id) => recentEventIds.value.add(id))
      // the first list load is not news
      if (!keptIds.value && (oldLen > 0 || newIds.length === 1)) {
        newEventsNote.value = `${newIds.length} new ${newIds.length === 1 ? 'event' : 'events'}`
      }

      setTimeout(() => {
        newIds.forEach((id) => recentEventIds.value.delete(id))
      }, 2000)
    }
  }
)

const router = useRouter()
const eventUuids = computed(() => visibleEvents.value.map((e) => e.uuid))

// Only the cards near the screen are in the DOM (audit 2.3: 500 cards made
// ~37 000 nodes and a 1 s first render).
const { scroller, range, padTop, padBottom, scrollToKey } = useVirtualFeed(eventUuids, { gap: 8 })
const renderedEvents = computed(() =>
  visibleEvents.value
    .slice(range.value.start, range.value.end)
    .map((event, i) => ({ event, position: range.value.start + i + 1 }))
)

// j/k walk the sticky block first, then the feed.
const navIds = computed(() => [...stickyEvents.value.map(({ uuid }) => uuid), ...eventUuids.value])
const findEvent = (id: string) =>
  stickyEvents.value.find((e) => e.uuid === id) ?? visibleEvents.value.find((e) => e.uuid === id)

// Beside the list a shell may show the open event (Desk).
const pane = usePane()
const linkTo = (event: ServerEvent<unknown>) =>
  event.type === EventTypes.Sentry
    ? { name: RouteName.SentryExceptionDetail, params: { id: event.uuid } }
    : { name: RouteName.EventPage, params: { type: event.type, id: event.uuid } }

const { focusedId, select, step } = useKeyboardNav(navIds, {
  ownsKey: pane?.ownsKey,
  scrollToId: (id) => {
    if (stickyIdSet.value.has(id)) {
      document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
      return
    }
    return scrollToKey(id)
  },
  onOpen: (id) => {
    const event = findEvent(id)
    if (event) router.push(linkTo(event))
  },
  onDelete: (id) => {
    if (lockedIds.items.value.includes(id)) {
      showToast('Remove the event from favorites to delete it')
      return
    }
    events.removeById(id).then((ok) => ok && showToast('Event deleted'))
  },
  onLock: (id) => {
    if (lockedIds.items.value.includes(id)) {
      lockedIds
        .remove(id)
        .then((ok) => ok && showToast(sticky.isSticky(id) ? UNFAVORITED_STICKY : 'Removed from favorites'))
    } else {
      lockedIds.add(id).then((ok) => ok && showToast('Added to favorites'))
    }
  },
  onSticky: (id) => {
    if (sticky.isSticky(id)) {
      sticky.unstick(id)
      showToast('Released from the top; the event is still in favorites')
    } else if (sticky.stick(id)) {
      showToast('Kept on top of the list, and added to favorites')
    }
  },
  onCopyPayload: (id) => {
    const event = findEvent(id)
    if (event) {
      copyTextToClipboard(JSON.stringify(event.payload, null, 2)).then(() =>
        showToast('Payload copied')
      )
    }
  },
  onScreenshot: async (id) => {
    // the focused card may be off screen, so not rendered
    if (!stickyIdSet.value.has(id)) await scrollToKey(id, 'auto')
    // The card itself: its outer box also folds it when it is deleted.
    const el = document.getElementById(id)?.querySelector('.preview-card__in')
    if (el) {
      screenshotingEventId.value = id
      // Wait a tick for Vue to hide controls
      setTimeout(() => {
        toBlob(el as HTMLElement)
          .then((blob) => {
            if (blob) {
              copyBlobToClipboard(blob).then(() => showToast('Screenshot copied'))
            }
          })
          .finally(() => {
            screenshotingEventId.value = null
          })
      }, 50)
    }
  }
})

if (pane?.name === 'list') {
  watch(pane.openId, (id) => select(id ?? null), { immediate: true })
  // Opened by a link, or after a reload: its row is in sight.
  const stop = watch(
    [scroller, eventUuids],
    async () => {
      const id = pane.openId.value
      if (!scroller.value) return
      await nextTick()
      stop()
      if (id && pane.isAddressed.value === false) await scrollToKey(id, 'auto')
    },
    { flush: 'post' }
  )
}
// Events kept on top come last: the newest one is offered first.
usePaneList(() => ({
  offers: [...visibleEvents.value, ...stickyEvents.value].map((event) => ({
    id: event.uuid,
    to: linkTo(event)
  })),
  isLoading: listState.value === 'loading',
  step: (by) => {
    step(by)
    const event = focusedId.value && findEvent(focusedId.value)
    if (event && event.uuid !== pane?.openId.value) router.push(linkTo(event))
  }
}))

// Favorites count the pinned events, not the whole feed.
// The same number as the page header: every pinned event, search or not.
const titleCount = computed(() => {
  if (!props.favoritesOnly) {
    return allEvents.value.length
  }
  const pinnedIds = new Set(lockedIds.items.value)
  return events.items.value.filter(({ uuid }) => pinnedIds.has(uuid)).length
})

usePaneTitle(computed(() => `${props.title || 'Events'}: ${titleCount.value} | Buggregator`))

// «HTTP dumps», but «SMTP events».
const nothingYet = computed(() => {
  if (props.type === EventTypes.Sentry) {
    return { title: 'No errors yet', text: 'Good news, or your app is not connected.' }
  }
  const name = PAGES_SETTINGS[props.type].sidebarTitle
  return { title: `No ${name.endsWith('s') ? name : `${name} events`} yet` }
})

// What the page shows when the feed has no card to show. A failed or running
// load is not "waiting for events", and an empty search or empty favorites
// say so instead of the SDK setup welcome.
// A search is checked before Favorites: pinned events that do not match the
// search are still favorites.
const emptyView = computed(() => {
  if (listState.value === 'loading' && !events.items.value.length) return 'loading'
  if (debouncedSearch.value.trim()) return 'no-match'
  if (props.favoritesOnly) return 'no-favorites'
  if (feedFilters.value.length) return 'no-feed-filter-match'
  // The page's own filter is on: events may exist, the guide would mislead.
  if (props.filter) return 'no-filter-match'
  return 'welcome'
})

const clearSearch = () => {
  searchQuery.value = ''
}
</script>

<template>
  <div class="layout-preview-events">
    <FeedFilterHiddenNote
      v-if="feedFilters.length"
      :type="type"
    />

    <!-- Above the cards: live events keep coming after a failed load. -->
    <StatusPanel
      v-if="listState === 'error'"
      tone="error"
      :compact="visibleEvents.length > 0"
      title="Could not load events"
      :text="listError"
      action-label="Try again"
      @action="events.getAll()"
    />

    <p
      class="sr-only"
      aria-live="polite"
    >
      {{ newEventsNote }}
    </p>

    <KeyHintBar bar="event-list" />

    <section
      v-if="stickyEvents.length"
      class="layout-preview-events__sticky"
      :aria-label="`Kept on top, ${stickyEvents.length} of ${settingsStore.stickyLimit}`"
      data-test="sticky-events"
    >
      <EventCardMapper
        v-for="event in stickyEvents"
        :id="event.uuid"
        :key="event.uuid"
        :event="event"
        role="article"
        tabindex="-1"
        class="layout-preview-events__event layout-preview-events__event--sticky"
        :class="{
          'layout-preview-events__event--focused': focusedId === event.uuid,
          'layout-preview-events__event--animate': recentEventIds.has(event.uuid)
        }"
      />
    </section>

    <div
      v-if="visibleEvents.length"
      ref="scroller"
      role="feed"
      :aria-label="`${props.title || 'Events'} feed, ${visibleEvents.length} items`"
      class="layout-preview-events__events"
    >
      <div
        class="layout-preview-events__list"
        :style="{ '--above': `${padTop}px`, '--below': `${padBottom}px` }"
      >
        <EventCardMapper
          v-for="{ event, position } in renderedEvents"
          :id="event.uuid"
          :key="event.uuid"
          :event="event"
          role="article"
          :aria-posinset="position"
          :aria-setsize="visibleEvents.length"
          tabindex="-1"
          data-virtual-item
          class="layout-preview-events__event"
          :class="{
            'layout-preview-events__event--focused': focusedId === event.uuid,
            'layout-preview-events__event--animate': recentEventIds.has(event.uuid)
          }"
        />
      </div>
      <!-- Room for the key hint bar, so it does not cover the last card. -->
      <div
        v-if="showHintBar"
        class="layout-preview-events__hint-room"
        aria-hidden="true"
      />
    </div>

    <template v-else-if="listState !== 'error'">
      <SkeletonLoader
        v-if="emptyView === 'loading'"
        variant="card"
        :rows="6"
        aria-label="Loading events"
      />

      <StatusPanel
        v-else-if="emptyView === 'no-favorites'"
        title="No favorites yet"
        text="The star on an event keeps it here. Favorites also survive Clear."
        action-label="Open all events"
        @action="router.push({ name: RouteName.Home })"
      />

      <StatusPanel
        v-else-if="emptyView === 'no-match'"
        :title="`No events match “${debouncedSearch.trim()}”`"
        action-label="Clear search"
        @action="clearSearch"
      />

      <StatusPanel
        v-else-if="emptyView === 'no-feed-filter-match'"
        title="No events match these filters"
        :text="`${feedFiltersText}. New events that match show up here.`"
        action-label="Clear all filters"
        data-test="feed-filters-empty"
        @action="eventsStore.setFilters([])"
      />

      <StatusPanel
        v-else-if="emptyView === 'no-filter-match'"
        :title="filterEmpty?.title ?? 'No events match the filter'"
        :text="filterEmpty?.text"
        :action-label="filterEmpty?.action ?? 'Clear the filter'"
        data-test="feed-filter-empty"
        @action="emit('clear-filter')"
      />

      <StatusPanel
        v-else-if="stickyEvents.length"
        title="No other events yet"
        text="New events show up here, under the ones kept on top."
        data-test="sticky-only"
      />

      <!-- Before «nothing yet»: that is not known while a period is chosen. -->
      <StatusPanel
        v-else-if="period !== DEFAULT_PERIOD"
        title="No events in this period"
        text="There are older ones, or none came yet."
        action-label="Show all time"
        data-test="empty-period"
        @action="eventsStore.setPeriod(DEFAULT_PERIOD)"
      />

      <!-- A page's own empty state (Sentry exceptions with traces or logs
           arrived, #9237) in place of the setup welcome. -->
      <slot
        v-else-if="$slots.empty"
        name="empty"
      />

      <!-- «How to connect» opens the setup help of the section (#5941). -->
      <NoEventsYet
        v-else-if="hasSetupHelp(type)"
        :section-id="type"
        :section-title="PAGES_SETTINGS[type].sidebarTitle"
        v-bind="nothingYet"
      >
        <template #mark>
          <EventTile
            :type="type"
            size="l"
          />
        </template>
      </NoEventsYet>

      <StatusPanel
        v-else
        title="No events yet"
        text="They show up here by themselves, the moment your app sends one."
      />
    </template>
  </div>
</template>

<style lang="scss">
.layout-preview-events {
  @apply flex flex-col h-full w-full;
}

%cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  max-width: 1400px;
  // Of the pane's width: 8 px on a phone, 16 px from 800 px on.
  padding: 12px clamp(8px, 2%, 16px);
}

// Sticky events (frontend#415): outside the scrolling feed, so they stay on
// top; at most half the list's height, then they scroll on their own.
.layout-preview-events__sticky {
  @apply relative shrink-0 max-h-[50%] overflow-y-auto;
  @apply border-b-2 border-blue-300 dark:border-blue-500/50;
  @apply bg-blue-50/40 dark:bg-blue-500/[0.04];
  @extend %cards;
}

.layout-preview-events__events {
  // Positioned: a hidden word of a card (sr-only) would stand outside the list
  // and give the page a second scroll, down to an empty screen.
  @apply relative flex-1 overflow-y-auto;
  // useVirtualFeed keeps the first visible card in place itself.
  overflow-anchor: none;
}

// The cards that are not rendered: useVirtualFeed says how much room they take.
.layout-preview-events__list {
  @extend %cards;

  padding-top: calc(12px + var(--above));
  padding-bottom: calc(12px + var(--below));
}

.layout-preview-events__hint-room {
  @apply hidden md:block h-10;
}

.layout-preview-events__event {
  scroll-margin: 8px;
}

.layout-preview-events__event--animate {
  animation: event-enter 0.25s ease-out both;
}

@keyframes event-enter {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.layout-preview-events__event:focus:not(.layout-preview-events__event--focused) {
  /* focus without a j/k selection (a click) needs no ring */
  outline: none;
}

.layout-preview-events__event--focused {
  outline: none;

  .preview-card__in {
    box-shadow: inset 0 0 0 2px var(--focus);
  }
}
</style>
