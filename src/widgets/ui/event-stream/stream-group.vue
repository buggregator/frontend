<script lang="ts" setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useOpenedErrors } from '@/entities/sentry'
import type { SentryTrace } from '@/entities/sentry/types'
import { eventLink } from '@/shared/lib/event-link'
import type { ServerEvent } from '@/shared/types'
import { AppButton, EventRow, EventTag, IconSvg } from '@/shared/ui'
import { DayLine } from '@/shared/ui/day-line'
import { clock, clockHint } from './clock'
import { unopenedError } from './fold-lines'
import { groupHead, hasHead } from './group-head'
import type { StreamGroup, StreamLine } from './types'

// What one request did: its head and at most five rows. An event that belongs
// to no request is one row.
type Props = {
  group: StreamGroup
  trace?: SentryTrace
  now: number
  // The event open beside the list.
  openId?: string
  // All of the request is: its head is marked, not the event.
  isHeadOpen?: boolean
  // The row the keys stand on.
  focusedId?: string | null
  // Came while the page was open, nobody has looked at them.
  fresh: Set<string>
  favorites: Set<string>
  // The day begins with it: «Yesterday, 24 December».
  day?: string
  // The page of one type: a row names its request itself.
  isFlat?: boolean
}
const props = defineProps<Props>()
const emit = defineEmits<{ remove: [line: StreamLine]; favorite: [line: StreamLine] }>()

const { isOpened } = useOpenedErrors()

const isGroup = computed(() => !props.isFlat && hasHead(props.group, props.trace))
const head = computed(() =>
  props.trace || isGroup.value ? groupHead(props.group, props.trace, props.now) : null
)
const request = computed(() =>
  props.isFlat && props.trace && head.value ? [head.value.verb, head.value.name].filter(Boolean).join(' ') : ''
)
const isStarred = computed(() => props.group.events.some(({ uuid }) => props.favorites.has(uuid)))

const has = (line: StreamLine, test: (event: ServerEvent<unknown>) => boolean) => line.events.some(test)
const rows = computed(() =>
  props.group.lines.map((line) => {
    const unopened = unopenedError(line, isOpened)
    return {
      line,
      selected: !props.isHeadOpen && !!props.openId && has(line, ({ uuid }) => uuid === props.openId),
      hot: !!unopened,
      fresh: has(line, ({ uuid }) => props.fresh.has(uuid)),
      starred: has(line, ({ uuid }) => props.favorites.has(uuid)),
      to: eventLink(unopened ?? line.target)
    }
  })
)
</script>

<template>
  <section
    class="stream-group"
    :class="{ 'stream-group--solo': !isGroup }"
    :aria-label="isGroup && head ? `${head.verb} ${head.name}`.trim() : undefined"
  >
    <DayLine :day="day" />
    <header
      v-if="isGroup && head"
      class="stream-group__head"
      :class="{ 'stream-group__head--open': isHeadOpen }"
      data-test="stream-head"
    >
      <span
        v-if="head.verb"
        class="stream-group__verb"
      >{{ head.verb }}</span>
      <RouterLink
        :to="{ ...eventLink(group.events[0]), query: { section: 'overview' } }"
        class="stream-group__name"
        :aria-current="isHeadOpen ? 'true' : undefined"
        :title="head.fullName"
      >
        {{ head.name }}
      </RouterLink>
      <EventTag
        v-if="head.isRunning"
        tone="info"
        class="stream-group__running"
      >
        <IconSvg
          name="running"
          size="xs"
        />running
      </EventTag>
      <EventTag
        v-else-if="head.state"
        class="stream-group__state"
        :tone="head.state.tone"
        :title="head.state.text"
      >
        {{ head.state.text }}
      </EventTag>
      <IconSvg
        v-if="isStarred"
        name="star"
        size="xs"
        filled
        class="stream-group__star"
      />
      <span class="stream-group__time stream-group__time--first">{{ head.duration }}</span>
      <time
        class="stream-group__time"
        :title="clockHint(group.startedAt)"
      >{{ clock(group.startedAt, false) }}</time>
    </header>

    <EventRow
      v-for="{ line, to, selected, hot, fresh: isFresh, starred } in rows"
      :id="line.id"
      :key="line.id"
      tabindex="-1"
      class="stream-group__row"
      :class="{ 'stream-group__row--focused': focusedId === line.id }"
      :type="line.type"
      :summary="line.summary"
      :count="line.count"
      :to="to"
      :selected="selected"
      :hot="hot"
      :fresh="isFresh"
      :short="line.isTally"
      :with-code="isGroup"
      :request="request"
      :time="isGroup ? '' : clock(line.target.timestamp)"
      :time-hint="clockHint(line.target.timestamp)"
    >
      <template #actions>
        <AppButton
          v-if="line.count === 1 && !line.isTally"
          icon="star"
          :icon-filled="starred"
          icon-only
          variant="quiet"
          size="sm"
          :label="starred ? 'Remove from favorites' : 'Add to favorites'"
          @click="emit('favorite', line)"
        />
        <AppButton
          icon="trash-bin"
          icon-only
          variant="quiet"
          size="sm"
          :label="line.events.length > 1 ? `Delete these ${line.events.length} events` : 'Delete'"
          @click="emit('remove', line)"
        />
      </template>
    </EventRow>
  </section>
</template>

<style lang="scss" scoped>
.stream-group {
  width: 100%;
  max-width: 1120px;
  margin-inline: auto;
  padding: 5px 0 7px;
  border-top: 1px solid var(--edge);
}

.stream-group--solo {
  padding-block: 3px;
}

.stream-group__head {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 32px;
  padding: 4px 8px;
  color: var(--text);
  font-size: 13.5px;
}

.stream-group__head--open {
  border-radius: 8px;
  background: var(--chosen);
  color: var(--on-chosen);

  .stream-group__verb,
  .stream-group__time {
    color: inherit;
  }
}

.stream-group__verb {
  @apply font-mono;

  flex: none;
  color: var(--text-2);
  font-size: 12px;
}

.stream-group__name {
  min-width: 0;
  overflow: hidden;
  color: inherit;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

a.stream-group__name:hover {
  text-decoration: underline;
}

.stream-group__running {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
}

// In a narrow list its words go first, the address keeps the room.
.stream-group__state {
  flex: 0 1000 auto;
  min-width: 34px;
}

.stream-group__star {
  flex: none;
  color: var(--accent);
}

.stream-group__time {
  @apply font-mono;

  flex: none;
  color: var(--text-2);
  font-size: 12px;
}

.stream-group__time--first {
  margin-left: auto;
}

.stream-group__row {
  scroll-margin: 8px;

  &:focus {
    outline: none;
  }
}

// The open one is filled already.
.stream-group__row--focused:not(.event-row--selected),
.stream-group__row:focus-visible {
  box-shadow: inset 0 0 0 2px var(--focus);
}
</style>
