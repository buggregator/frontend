<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { SearchField, IconSvg } from '@/shared/ui'
import type { BroadcastChannel } from '../../lib/channels'
import { formatClock } from '../../lib/format'
import { broadcastProblems, PROBLEM_ICON } from '../../lib/payload'
import { ALL_CHANNELS, listKeyTarget } from '../../lib/use-broadcast-console'

// The console's channel list (#6614): «All channels», then one row per channel,
// newest activity first; a strip above the stream in a narrow pane. Arrow keys, Home and End move between rows; Enter or
// Space picks one. One tab stop: the picked row (or the first).
type Props = {
  channels: BroadcastChannel[]
  selectedId: string | null
  totalEvents: number
  totalChannels: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: [id: string] }>()
const filter = defineModel<string>('filter', { default: '' })

type Row = { id: string; channel: BroadcastChannel | null }
const rows = computed<Row[]>(() => [
  { id: ALL_CHANNELS, channel: null },
  ...props.channels.map((channel) => ({ id: channel.id, channel }))
])

// The one tab stop follows the focus (roving tabindex); a new pick moves it
// to the picked row.
const pickedIndex = () => Math.max(0, rows.value.findIndex((r) => r.id === props.selectedId))
const focusIndex = ref(pickedIndex())
watch(() => props.selectedId, () => (focusIndex.value = pickedIndex()))
const tabStop = computed(() => Math.min(focusIndex.value, rows.value.length - 1))

const list = ref<HTMLElement | null>(null)
const onKey = async (e: KeyboardEvent, index: number) => {
  const next = listKeyTarget(e.key, index, rows.value.length)
  if (next === null) return
  e.preventDefault()
  focusIndex.value = next
  await nextTick()
  list.value?.querySelectorAll<HTMLElement>('[data-channel-row]')[next]?.focus()
}

const lastLine = (c: BroadcastChannel) => {
  const p = c.last.payload
  const problem = broadcastProblems(p).find((x) => x.tone !== 'info')
  const time = formatClock(c.last.timestamp).slice(0, 8)
  const name = p.name.split('\\').pop()
  if (problem) return { tone: problem.tone, icon: PROBLEM_ICON[problem.tone], text: `${time} ${problem.text}` }
  if (c.channels.length > 1) return { tone: null, text: `${c.channels.length} channels · ${time} ${name}` }
  return { tone: null, text: `${time} ${name}` }
}
</script>

<template>
  <aside
    class="bc-channels"
    aria-label="Channels"
  >
    <div class="bc-channels__filter">
      <SearchField
        v-model="filter"
        class="bc-channels__input"
        placeholder="Filter channels"
        label="Filter channels"
        :shortcut="false"
      />
    </div>
    <div
      ref="list"
      class="bc-channels__list"
    >
      <button
        v-for="(row, i) in rows"
        :key="row.id"
        type="button"
        class="bc-channels__row"
        :class="{ 'bc-channels__row--on': row.id === selectedId }"
        :aria-current="row.id === selectedId ? 'true' : undefined"
        :tabindex="i === tabStop ? 0 : -1"
        data-channel-row
        @click="emit('select', row.id)"
        @keydown="onKey($event, i)"
        @focus="focusIndex = i"
      >
        <template v-if="row.channel">
          <span
            class="bc-channels__name"
            :title="row.channel.id"
          >{{ row.channel.id }}</span>
          <span class="bc-channels__count">{{ row.channel.count }}<span class="sr-only"> events</span></span>
          <span class="bc-channels__more">
            <span class="bc-channels__kind">{{ row.channel.kind }}</span>,
            <span :class="lastLine(row.channel).tone && `bc-channels__last--${lastLine(row.channel).tone}`"><IconSvg
              v-if="lastLine(row.channel).icon"
              class="bc-channels__icon"
              :name="lastLine(row.channel).icon!"
              size="xs"
            /> {{ lastLine(row.channel).text }}</span>
          </span>
        </template>
        <template v-else>
          <span class="bc-channels__name">All channels</span>
          <span class="bc-channels__count">{{ totalEvents }}<span class="sr-only"> events</span></span>
          <span class="bc-channels__more">{{ plainCountOf(totalChannels, 'channel') }}</span>
        </template>
      </button>
      <p
        v-if="!channels.length && filter"
        class="bc-channels__none"
      >
        No channel matches “{{ filter }}”.
      </p>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.bc-channels {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
}

.bc-channels__filter {
  flex: none;
}

.bc-channels__list {
  display: grid;
  gap: 1px;
  align-content: start;
  min-height: 0;
  overflow-y: auto;
  position: relative;
}

.bc-channels__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 8px;
  width: 100%;
  padding: 5px 8px;
  border-radius: 6px;
  color: var(--text);
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.bc-channels__row--on,
.bc-channels__row--on:hover {
  background: var(--chosen);
  color: var(--on-chosen);
}

.bc-channels__name,
.bc-channels__more {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bc-channels__name,
.bc-channels__count {
  @apply font-mono;

  font-size: 12px;
  line-height: 20px;
}

.bc-channels__count {
  color: var(--text-3);
}

.bc-channels__more {
  grid-column: 1 / -1;
  color: var(--text-3);
  font-size: 12px;
}

.bc-channels__row--on .bc-channels__count,
.bc-channels__row--on .bc-channels__more {
  color: inherit;
}

.bc-channels__icon {
  display: inline-block;
  vertical-align: -1px;
}

.bc-channels__last--error {
  color: var(--err);
}

.bc-channels__last--warning {
  color: var(--warn);
}

.bc-channels__none {
  padding: 5px 8px;
  color: var(--text-2);
  font-size: 12.5px;
}

@container broadcast (max-width: 760px) {
  .bc-channels__list {
    display: flex;
    overflow: auto hidden;
  }

  .bc-channels__row {
    flex: none;
    width: auto;
    max-width: 240px;
    padding: 9px 8px;
  }
}
</style>
