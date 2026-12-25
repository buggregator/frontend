<script lang="ts" setup>
import { computed, ref } from 'vue'
import { eventKind } from '../../constants'
import { formatDate, fromNow } from '../../lib/formats/date-time'
import { lazyWindow } from '../../lib/lazy-window'
import { type EventType, type LabelColor, type NormalizedEvent, RouteName } from '../../types'
import { AppButton } from '../app-button'
import { EventTag, type TagTone } from '../event-tag'
import { HighlightText } from '../highlight-text'
import { type CardMenuItem, DownloadType } from './types'

// Opened by a click: not in the first load.
const CardMenu = lazyWindow(() => import('./card-menu.vue').then((m) => m.default))

type Props = {
  eventType: EventType | 'unknown'
  eventId: NormalizedEvent<unknown>['id']
  labels: NormalizedEvent<unknown>['labels']
  eventDate?: Date | null
  // What a folded card still says.
  summary?: string
  isOpen: boolean
  isLocked: boolean
  // Kept on top of the list (frontend#415).
  isSticky?: boolean
  // The server updates this event in place (frontend#416).
  replaceKey?: string
  // Set while every project is on screen.
  projectName?: string
  isVisibleControls: boolean
}

type Emits = {
  delete: [value: boolean]
  toggleView: [value: boolean]
  copy: [value: boolean]
  download: [value: DownloadType]
  lock: [value: boolean]
  sticky: [value: boolean]
}

const props = withDefaults(defineProps<Props>(), {
  eventDate: null,
  summary: '',
  isSticky: false,
  replaceKey: '',
  projectName: ''
})
const emit = defineEmits<Emits>()

const link = computed(() => ({
  name: RouteName.EventPage,
  params: { type: props.eventType, id: props.eventId }
}))

const time = computed(() => (props.eventDate ? formatDate(props.eventDate, 'HH:mm:ss') : ''))
// Read when the pointer comes, so «5 minutes ago» is right then.
const timeHint = ref('')
const readTime = () => {
  timeHint.value = `${formatDate(props.eventDate)}, ${fromNow(props.eventDate)}`
}

const TONES: Partial<Record<LabelColor, TagTone>> = {
  red: 'err', orange: 'warn', amber: 'warn', green: 'ok', blue: 'info', cyan: 'info'
}
const tags = computed(() =>
  props.labels.map((label) => {
    if (typeof label === 'string') return { text: label }
    if ('color' in label) return { text: label.text, tone: TONES[label.color] }
    return { text: label.value, name: label.title, hint: label.context }
  })
)

const foldLabel = computed(() => (props.isOpen ? 'Collapse event' : 'Expand event'))
const stickyLabel = computed(() =>
  props.isSticky ? 'Release event from the top of the list' : 'Keep event on top of the list'
)
const lockLabel = computed(() =>
  props.isLocked ? 'Remove event from favorites' : 'Add event to favorites'
)

type MenuKind = 'save' | 'more'
const menu = ref<{ kind: MenuKind; anchor: HTMLElement } | null>(null)
const openMenu = (kind: MenuKind, event: MouseEvent) => {
  const anchor = event.currentTarget as HTMLElement
  menu.value = menu.value?.kind === kind ? null : { kind, anchor }
}

const SAVE: CardMenuItem[] = [
  { id: DownloadType.Image, label: 'Picture, PNG', icon: 'file-image' },
  { id: DownloadType.File, label: 'Payload, JSON', icon: 'file-code' }
]
const menuItems = computed<CardMenuItem[]>(() =>
  menu.value?.kind === 'save'
    ? SAVE
    : [
        {
          id: 'fold',
          label: foldLabel.value,
          icon: props.isOpen ? 'chevron-up' : 'chevron-down'
        },
        { id: 'sticky', label: stickyLabel.value, icon: 'sticky' },
        { id: 'copy', label: 'Copy event as image', icon: 'copy', disabled: !props.isOpen },
        { id: DownloadType.File, label: 'Download JSON', icon: 'download' },
        { id: 'delete', label: 'Delete event', icon: 'trash-bin', danger: true, disabled: props.isLocked }
      ]
)
const ACTIONS: Record<string, () => void> = {
  fold: () => emit('toggleView', true),
  sticky: () => emit('sticky', true),
  copy: () => emit('copy', true),
  delete: () => emit('delete', true),
  [DownloadType.File]: () => emit('download', DownloadType.File),
  [DownloadType.Image]: () => emit('download', DownloadType.Image)
}
const run = (id: string) => ACTIONS[id]?.()
</script>

<template>
  <div class="pc-header">
    <RouterLink
      :to="link"
      class="pc-header__kind"
    >
      {{ eventKind(eventType) }}
    </RouterLink>

    <time
      v-if="time"
      class="pc-header__time"
      :datetime="eventDate?.toISOString()"
      :title="timeHint"
      @pointerenter="readTime"
    >{{ time }}</time>

    <div
      v-if="projectName || replaceKey || tags.length"
      class="pc-header__tags"
    >
      <!-- Which project, while every project is on screen -->
      <EventTag
        v-if="projectName"
        data-test="project-name"
        :title="`Project: ${projectName}`"
      >
        {{ projectName }}
      </EventTag>

      <!-- Updated in place by events with the same replace key -->
      <EventTag
        v-if="replaceKey"
        tone="ok"
        data-test="live-marker"
        :title="`Updated in place: new events with replace key «${replaceKey}» replace this one`"
      >
        live
      </EventTag>

      <EventTag
        v-for="(tag, i) in tags"
        :key="i"
        :tone="tag.tone"
        :title="tag.hint"
      >
        <template v-if="tag.name">
          {{ tag.name }}
        </template>
        <HighlightText :text="tag.text" />
      </EventTag>
    </div>

    <span
      v-if="!isOpen && summary"
      class="pc-header__summary"
    ><slot name="summary">{{ summary }}</slot></span>

    <div class="pc-header__actions">
      <AppButton
        :to="link"
        variant="quiet"
        icon="arrow-right"
        icon-only
        label="Open full event"
      />
      <AppButton
        class="pc-header__wide"
        variant="quiet"
        :icon="isOpen ? 'chevron-up' : 'chevron-down'"
        icon-only
        :label="foldLabel"
        :aria-expanded="isOpen"
        @click="run('fold')"
      />
      <!-- Not in a picture of the card; there all the same, so the focus stays. -->
      <div
        class="pc-header__controls"
        :class="{ 'pc-header__controls--off': !isVisibleControls }"
      >
        <AppButton
          v-if="isOpen"
          class="pc-header__wide"
          variant="quiet"
          icon="copy"
          icon-only
          label="Copy event as image"
          @click="run('copy')"
        />
        <AppButton
          class="pc-header__wide"
          variant="quiet"
          icon="download"
          icon-only
          label="Download event"
          aria-haspopup="menu"
          :aria-expanded="menu?.kind === 'save'"
          @click="openMenu('save', $event)"
        />
        <AppButton
          class="pc-header__wide"
          variant="quiet"
          icon="sticky"
          icon-only
          :label="stickyLabel"
          :pressed="isSticky"
          @click="run('sticky')"
        />
        <AppButton
          variant="quiet"
          icon="star"
          :icon-filled="isLocked"
          icon-only
          :label="lockLabel"
          :pressed="isLocked"
          @click="emit('lock', true)"
        />
        <AppButton
          class="pc-header__wide"
          variant="danger"
          icon="trash-bin"
          icon-only
          label="Delete event"
          :disabled="isLocked"
          @click="run('delete')"
        />
        <AppButton
          class="pc-header__narrow"
          variant="quiet"
          icon="more"
          icon-only
          label="More actions"
          aria-haspopup="menu"
          :aria-expanded="menu?.kind === 'more'"
          @click="openMenu('more', $event)"
        />
      </div>
    </div>

    <CardMenu
      v-if="menu"
      :anchor="menu.anchor"
      :items="menuItems"
      :label="menu.kind === 'save' ? 'Download event' : 'More actions'"
      @pick="run"
      @close="menu = null"
    />
  </div>
</template>

<style lang="scss" scoped>
.pc-header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 30px;
}

.pc-header__kind {
  flex: none;
  color: var(--text);
  font-weight: 600;
}

.pc-header__time {
  @apply font-mono;

  flex: none;
  color: var(--text-3);
  font-size: 12px;
}

.pc-header__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  min-width: 0;

  // One very long label leaves room for the title of a folded card.
  > * {
    max-width: 260px;
  }
}

.pc-header__summary {
  flex: 1 1 120px;
  min-width: 0;
  overflow: hidden;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pc-header__actions,
.pc-header__controls {
  display: flex;
  flex: none;
}

.pc-header__actions {
  margin-left: auto;
}

.pc-header__controls--off {
  opacity: 0;
}

.pc-header__narrow {
  display: none;
}

// The width of the card, not of the window: a list may stand beside something.
@container card (max-width: 640px) {
  .pc-header__tags,
  .pc-header__summary,
  .pc-header__wide {
    display: none;
  }

  .pc-header__narrow {
    display: inline-flex;
  }
}
</style>
