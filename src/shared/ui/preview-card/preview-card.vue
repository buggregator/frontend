<script lang="ts" setup generic="T">
import { ref, computed } from 'vue'
import { copyBlobToClipboard } from '../../lib/clipboard'
import { eventLink } from '../../lib/event-link'
import { logger } from '../../lib/logger'
import { download, toBlob, toPng } from '../../lib/snapshot'
import { UNFAVORITED_STICKY, useStickyEvents } from '../../lib/sticky-events'
import { useEvents } from '../../lib/use-events'
import { screenshotingEventId, showToast } from '../../lib/use-keyboard-nav'
import type { NormalizedEvent } from '../../types'
import { EventTile } from '../event-tile'
import { HighlightText } from '../highlight-text'
import { collapsedCardIds } from './collapsed-cards'
import PreviewCardFooter from './preview-card-footer.vue'
import PreviewCardHeader from './preview-card-header.vue'
import { DownloadType } from './types'

// The frame of a feed card, the same for every type of event: the tile, the
// title and the second line, the actions, the facts at the bottom. A type puts
// only what is its own into the slot.
type Props = {
  event: NormalizedEvent<T>
  title?: string
  // A line under the title: who to whom, what the error says.
  subtitle?: string
  // What a folded card says, for a type without a title of its own; drawn by
  // the slot `folded` when there is one.
  summary?: string
  // Nobody has opened it yet.
  hot?: boolean
}

const props = withDefaults(defineProps<Props>(), { title: '', subtitle: '', summary: '', hot: false })
const foldedText = computed(() => props.title || props.subtitle || props.summary)

const isCollapsed = computed({
  get: () => collapsedCardIds.value.has(props.event.id),
  set: (collapsed: boolean) => {
    if (collapsed) collapsedCardIds.value.add(props.event.id)
    else collapsedCardIds.value.delete(props.event.id)
  }
})
const isVisibleControlsLocal = ref(true)
const isVisibleControls = computed(
  () => isVisibleControlsLocal.value && screenshotingEventId.value !== props.event.id
)

const eventRef = ref<HTMLElement | null>(null)
const link = computed(() => eventLink({ type: props.event.type, uuid: props.event.id }))
// A card is open from its first frame (no grow-in on mount): the feed mounts
// cards as they scroll into view, and a grow-in made them start at 0 px. New
// events get the feed's own entry animation; deleting still collapses.
const isDeleting = ref(false)
const { events, lockedIds, replaceKeys, projectNames } = useEvents()

const isLocked = computed(() => (lockedIds?.items.value || []).includes(props.event.id))

const normalizedOrigin = computed(() => {
  // Filter before String(): String(null) is «null», which then shows as a value.
  const originEntriesList = Object.entries(props.event.origin || {})
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => [key, String(value)])

  return originEntriesList.length > 0 ? Object.fromEntries(originEntriesList) : null
})

const toggleView = () => {
  isCollapsed.value = !isCollapsed.value
}

const changeVisibleControls = (value = true) => {
  isVisibleControlsLocal.value = value
}

const deleteEvent = () => {
  isDeleting.value = true

  // The card fades out first; «Undo» brings it back.
  setTimeout(() => {
    events?.removeList([props.event.id])
    isDeleting.value = false
  }, 350)
}

const sticky = useStickyEvents()
const isSticky = computed(() => sticky.isSticky(props.event.id))
const toggleSticky = () => sticky.toggle(props.event.id)

// Updated in place by the server (frontend#416).
const replaceKey = computed(() => replaceKeys?.value?.[props.event.id] ?? '')

// Which project it belongs to, while every project is on screen.
const projectName = computed(() => projectNames?.value?.[props.event.id] ?? '')

const toggleEventLock = () => {
  if (isLocked.value) {
    lockedIds
      ?.remove(props.event.id)
      .then((ok) => ok && isSticky.value && showToast(UNFAVORITED_STICKY))
  } else {
    lockedIds?.add(props.event.id)
  }
}

const downloadImage = () => {
  changeVisibleControls(false)

  if (eventRef.value) {
    toPng(eventRef.value)
      .then((dataUrl) => download(dataUrl, `${props.event.type}-${props.event.id}.png`))
      .catch((e) => logger(['UI: Operation failed', e]))
      .finally(() => {
        changeVisibleControls(true)
      })
  }
}

const downloadFile = async () => {
  try {
    const event = await events?.getItem(props.event.id)

    if (event) {
      await download(
        JSON.stringify(event, null, 2),
        `${props.event.type}-${props.event.id}.json`,
        'application/json'
      )
    }
  } catch (e) {
    logger(['UI: Failed to download event JSON', e])
  }
}

const downloadEvent = (type: DownloadType) => {
  if (type === DownloadType.Image) {
    downloadImage()
  } else {
    downloadFile()
  }
}

const copyCode = () => {
  changeVisibleControls(false)

  if (eventRef.value) {
    // TODO: fix console error on copy
    toBlob(eventRef.value)
      .then((blob) => {
        if (blob) {
          copyBlobToClipboard(blob)
        }
      })
      .catch((e) => logger(['UI: Operation failed', e]))
      .finally(() => {
        changeVisibleControls(true)
      })
  }
}
</script>

<template>
  <div
    :id="event.id"
    class="preview-card"
    :class="[
      `preview-card--type-${event.type}`,
      isDeleting ? 'preview-card--deleting' : 'preview-card--initialized'
    ]"
  >
    <div class="preview-card__fold">
      <div
        ref="eventRef"
        class="preview-card__in"
      >
        <EventTile
          class="preview-card__tile"
          :type="event.type"
          :hot="hot"
        />

        <PreviewCardHeader
          :event-type="event.type"
          :event-id="event.id"
          :labels="event.labels"
          :event-date="event.date"
          :summary="foldedText"
          :is-open="!isCollapsed"
          :is-locked="isLocked"
          :is-sticky="isSticky"
          :replace-key="replaceKey"
          :project-name="projectName"
          :is-visible-controls="isVisibleControls"
          @toggle-view="toggleView"
          @delete="deleteEvent"
          @copy="copyCode"
          @download="downloadEvent"
          @lock="toggleEventLock"
          @sticky="toggleSticky"
          @dblclick="toggleView"
        >
          <template
            v-if="$slots.folded"
            #summary
          >
            <slot name="folded" />
          </template>
        </PreviewCardHeader>

        <!-- On a narrow card the head has no room for it. -->
        <p
          v-if="isCollapsed && foldedText"
          class="preview-card__folded"
        >
          <slot name="folded">
            {{ foldedText }}
          </slot>
        </p>

        <div
          v-if="!isCollapsed"
          class="preview-card__body"
        >
          <h2
            v-if="title"
            class="preview-card__title"
          >
            <RouterLink :to="link">
              <slot name="title">
                <HighlightText :text="title" />
              </slot>
            </RouterLink>
          </h2>
          <p
            v-if="subtitle || $slots.subtitle"
            class="preview-card__subtitle"
          >
            <slot name="subtitle">
              <HighlightText :text="subtitle" />
            </slot>
          </p>

          <slot />

          <PreviewCardFooter
            v-if="normalizedOrigin || event.serverName || $slots.facts"
            :server-name="event.serverName"
            :origin-config="normalizedOrigin"
          >
            <slot name="facts" />
          </PreviewCardFooter>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.preview-card {
  display: grid;
  grid-template-rows: 0fr;
  transition:
    grid-template-rows 0.2s ease-in-out,
    opacity 0.2s ease;
  container: card / inline-size;
}

.preview-card--initialized {
  grid-template-rows: 1fr;
}

.preview-card--deleting {
  opacity: 0;
  transition-duration: 0.3s;
}

.preview-card__fold {
  min-width: 0;
  overflow: hidden;
  border-radius: var(--card-r);
}

.preview-card__in {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 0 12px;
  padding: 9px 10px 12px 12px;
  border-radius: var(--card-r);
  background: var(--card);
  box-shadow: inset 0 0 0 1px var(--edge);
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
}

.preview-card__body {
  grid-column: 2;
  min-width: 0;
  padding-right: 6px;
}

.preview-card__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;

  a:hover {
    color: var(--link);
  }
}

.preview-card__subtitle {
  display: -webkit-box;
  overflow: hidden;
  margin-top: 1px;
  color: var(--text-2);
  overflow-wrap: anywhere;
  white-space: pre-line;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
}

.preview-card__folded {
  display: none;
}

@container card (max-width: 640px) {
  // In line with the type and the time, whatever the shape of the tile.
  .preview-card__tile {
    align-self: center;
  }

  .preview-card__folded {
    display: block;
    grid-column: 1 / -1;
    padding: 4px 4px 0 0;
    overflow: hidden;
    color: var(--text-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .preview-card__in {
    gap: 0 10px;
    padding: 8px 6px 10px 10px;
  }

  .preview-card__body {
    grid-column: 1 / -1;
    padding: 6px 4px 0 0;
  }
}
</style>
