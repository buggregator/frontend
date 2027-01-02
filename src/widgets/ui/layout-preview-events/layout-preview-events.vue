<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { copyBlobToClipboard } from '@/shared/lib/clipboard'
import { eventLink } from '@/shared/lib/event-link'
import { useFeedFiltersRoute } from '@/shared/lib/feed-filters'
import { wordOf } from '@/shared/lib/formats/count-text'
import { withDays } from '@/shared/lib/formats/day-label'
import { useToday } from '@/shared/lib/formats/use-today'
import { usePaneTitle } from '@/shared/lib/shell'
import { useKeyHints } from '@/shared/lib/shortcuts'
import { toBlob } from '@/shared/lib/snapshot'
import { useCameFrom } from '@/shared/lib/use-came-from'
import { useEventActions } from '@/shared/lib/use-event-actions'
import { useEvents } from '@/shared/lib/use-events'
import { useKeyboardNav, showToast, screenshotingEventId } from '@/shared/lib/use-keyboard-nav'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { StatusPanel } from '@/shared/ui'
import { DayLine } from '@/shared/ui/day-line'
import { EventCardMapper } from '../event-card-mapper'
import { KeyHintBar } from '../key-hint-bar'
import FeedEmpty from './feed-empty.vue'
import { useFeedEvents, type FeedProps } from './use-feed-events'

// Its own chunk: the first load does not grow with it. The filters
// themselves are in the page header (row 2).
const FeedFilterHiddenNote = defineAsyncComponent(
  () => import('../feed-bar/feed-filter-hidden-note.vue')
)

// Only a list that does not end needs it.
const FeedOlder = defineAsyncComponent(() => import('../feed-older').then((m) => m.FeedOlder))

const props = withDefaults(defineProps<FeedProps>(), {
  title: '',
  favoritesOnly: false,
  filter: undefined,
  filterEmpty: undefined
})

// count: the cards on the page, and how many there are without the search and
// the page's filter.
const emit = defineEmits<{ 'clear-filter': []; count: [shown: number, total: number] }>()

const { events } = useEvents()
const eventsStore = useEventsStore()
const settingsStore = useSettingsStore()
const { keptIds, filters: feedFilters } = storeToRefs(eventsStore)

const { remove, toggleFavorite, toggleSticky, copyPayload } = useEventActions()
const { load, older, pageTitle, stickyEvents, stickyIdSet, visibleEvents, total, debouncedSearch } = useFeedEvents(props)

// Feed filters (frontend#225) are mirrored in the page address.
useFeedFiltersRoute()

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
        newEventsNote.value = `${newIds.length} new ${wordOf(newIds.length, 'event')}`
      }

      setTimeout(() => {
        newIds.forEach((id) => recentEventIds.value.delete(id))
      }, 2000)
    }
  }
)

const router = useRouter()
const eventUuids = computed(() => visibleEvents.value.map((e) => e.uuid))

// A card shows only the clock: where the day changes, a line says it.
const today = useToday()
const rows = computed(() =>
  withDays(visibleEvents.value, ({ uuid }) => uuid, ({ timestamp }) => new Date(timestamp * 1000 || NaN), today())
)
const positions = computed(() => new Map(eventUuids.value.map((id, i) => [id, i + 1])))

// Only the cards near the screen are in the DOM (audit 2.3: 500 cards made
// ~37 000 nodes and a 1 s first render).
const { scroller, range, padTop, padBottom, scrollToKey } = useVirtualFeed(
  computed(() => rows.value.map(({ key }) => key)),
  { gap: 8 }
)
const renderedRows = computed(() => rows.value.slice(range.value.start, range.value.end))

// j/k walk the sticky block first, then the feed.
const navIds = computed(() => [...stickyEvents.value.map(({ uuid }) => uuid), ...eventUuids.value])
const findEvent = (id: string) =>
  stickyEvents.value.find((e) => e.uuid === id) ?? visibleEvents.value.find((e) => e.uuid === id)

// Never in a pane: Desk lists events by its own feed (event-feed).
const { focusedId, focusOn } = useKeyboardNav(navIds, {
  scrollToId: (id) => {
    if (stickyIdSet.value.has(id)) {
      document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
      return
    }
    return scrollToKey(id)
  },
  onOpen: (id) => {
    const event = findEvent(id)
    if (event) router.push(eventLink(event))
  },
  onDelete: (id) => remove([id]),
  onLock: toggleFavorite,
  onSticky: toggleSticky,
  onCopyPayload: (id) => copyPayload(findEvent(id)),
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

useCameFrom(navIds, async (id) => {
  if (!stickyIdSet.value.has(id)) await scrollToKey(id, 'auto')
  // Until the heights of the cards settle: a card drawn anew loses the focus.
  await new Promise((done) => setTimeout(done, 100))
  const now = document.activeElement
  if (!now || now === document.body || now.id === 'main-content') focusOn(id)
})

usePaneTitle(pageTitle)
</script>

<template>
  <div class="layout-preview-events">
    <FeedFilterHiddenNote
      v-if="feedFilters.length"
      :type="type"
    />

    <!-- Above the cards: live events keep coming after a failed load. -->
    <StatusPanel
      v-if="load.state === 'error'"
      tone="error"
      :compact="visibleEvents.length > 0"
      title="Could not load events"
      :text="load.error"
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
        <template
          v-for="{ key, item, day } in renderedRows"
          :key="key"
        >
          <EventCardMapper
            v-if="item"
            :id="key"
            :event="item"
            role="article"
            :aria-posinset="positions.get(key)"
            :aria-setsize="visibleEvents.length"
            tabindex="-1"
            data-virtual-item
            class="layout-preview-events__event"
            :class="{
              'layout-preview-events__event--focused': focusedId === key,
              'layout-preview-events__event--animate': recentEventIds.has(key)
            }"
          />
          <!-- A feed holds articles only. -->
          <DayLine
            v-else
            :id="key"
            :day="day"
            role="presentation"
            data-virtual-item
          />
        </template>
      </div>
      <FeedOlder
        v-if="older"
        v-bind="older"
        :root="scroller"
      />
      <!-- Room for the key hint bar, so it does not cover the last card. -->
      <div
        v-if="showHintBar"
        class="layout-preview-events__hint-room"
        aria-hidden="true"
      />
    </div>

    <FeedEmpty
      v-else-if="load.state !== 'error'"
      v-bind="props"
      :search="debouncedSearch"
      :has-sticky="stickyEvents.length > 0"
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
      v-if="older && !visibleEvents.length"
      v-bind="older"
    />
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
