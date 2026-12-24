<script lang="ts" setup>
import { computed } from 'vue'
import { formatFileSize } from '@/shared/lib/formats/format-file-size'
import { IconSvg } from '@/shared/ui'
import { formatClock } from '../../lib/format'
import { broadcastProblems, PROBLEM_ICON } from '../../lib/payload'
import type { BroadcastEvent } from '../../types'
import { BroadcastChannelTag } from '../broadcast-channel-tag'

// One event in the console's stream: time, name, channels, the start of the
// data, size. A button: it unfolds the event in place (#6614).
type Props = {
  event: BroadcastEvent
  expanded?: boolean
  controls?: string
  // Channel tags shown before «+N».
  maxChannels?: number
}

const props = withDefaults(defineProps<Props>(), { expanded: false, controls: undefined, maxChannels: 1 })
defineEmits<{ toggle: [] }>()

// Pusher's limit (handler.go maxDataBytes).
const LIMIT = 10 * 1024

const p = computed(() => props.event.payload)
const shownChannels = computed(() => p.value.channels.slice(0, props.maxChannels))
const moreChannels = computed(() => p.value.channels.length - shownChannels.value.length)
const preview = computed(() => (p.value.encrypted ? 'encrypted' : p.value.data.slice(0, 200)))
const worst = computed(() => {
  const tones = broadcastProblems(p.value).map((x) => x.tone)
  return tones.includes('error') ? 'error' : tones.includes('warning') ? 'warning' : null
})
// The short name: Laravel sends the class (Illuminate\Notifications\…\Name).
const shortName = computed(() => p.value.name.split('\\').pop() || p.value.name)
</script>

<template>
  <button
    type="button"
    class="bc-row"
    :class="{ 'bc-row--open': expanded }"
    :aria-expanded="expanded"
    :aria-controls="controls"
    @click="$emit('toggle')"
  >
    <span class="bc-row__time">{{ formatClock(event.timestamp) }}</span>
    <span
      class="bc-row__name"
      :title="p.name"
    >{{ shortName }}</span>
    <span class="bc-row__channels">
      <BroadcastChannelTag
        v-for="c in shownChannels"
        :key="c"
        :channel="c"
      />
      <span
        v-if="moreChannels > 0"
        class="bc-row__more"
      >+{{ moreChannels }}</span>
    </span>
    <span class="bc-row__data">
      <template v-if="worst"><IconSvg
        class="bc-row__problem"
        :class="`bc-row__problem--${worst}`"
        :name="PROBLEM_ICON[worst]"
        size="xs"
      /><span class="sr-only">{{ worst }}:</span></template>{{ preview }}
    </span>
    <span
      class="bc-row__size"
      :class="{ 'bc-row__size--over': p.size > LIMIT }"
    >{{ formatFileSize(p.size) }}</span>
  </button>
</template>

<style lang="scss" scoped>
.bc-row {
  display: grid;
  grid-template-columns: 92px minmax(110px, 0.8fr) minmax(130px, 1.1fr) minmax(0, 1.5fr) 66px;
  gap: 0 12px;
  align-items: center;
  width: 100%;
  min-height: 32px;
  padding: 0 14px;
  border-top: 1px solid var(--edge);
  color: var(--text);
  font-size: 12.5px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.bc-row--open,
.bc-row--open:hover {
  background: var(--chosen);
}

.bc-row__time,
.bc-row__data,
.bc-row__size,
.bc-row__more {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
}

.bc-row--open .bc-row__time,
.bc-row--open .bc-row__data,
.bc-row--open .bc-row__size,
.bc-row--open .bc-row__more,
.bc-row--open :deep(.bc-tag__kind) {
  color: var(--text-2);
}

.bc-row__name,
.bc-row__data {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bc-row__name {
  font-weight: 600;
}

.bc-row__channels {
  display: flex;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.bc-row__more {
  flex: none;
}

.bc-row__problem {
  display: inline-block;
  margin-right: 5px;
  vertical-align: -1px;
}

.bc-row__problem--error {
  color: var(--err);
}

.bc-row__problem--warning {
  color: var(--warn);
}

.bc-row__size {
  text-align: right;
  white-space: nowrap;
}

.bc-row .bc-row__size--over {
  color: var(--warn);
  font-weight: 600;
}

@container broadcast (max-width: 760px) {
  .bc-row {
    grid-template: 'time name size' 'time channels channels' '. data data' / 88px minmax(0, 1fr) auto;
    padding: 6px 12px;
  }

  .bc-row__time {
    grid-area: time;
    align-self: start;
    line-height: 19px;
  }

  .bc-row__name {
    grid-area: name;
  }

  .bc-row__channels {
    grid-area: channels;
  }

  .bc-row__data {
    grid-area: data;
  }

  .bc-row__size {
    grid-area: size;
  }
}
</style>
