<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, IconSvg, PreviewCard } from '@/shared/ui'
import { broadcastProblems, PROBLEM_ICON } from '../../lib/payload'
import type { BroadcastPayload } from '../../types'

// A broadcast in the main feed (#6614): the event, its channels, what a real
// server would refuse, the start of the data. Its page is the channel console,
// open on this event.
type Props = {
  event: NormalizedEvent<BroadcastPayload>
}

const props = defineProps<Props>()

const MAX_CHANNELS = 3

const p = computed(() => props.event.payload)
const shortName = computed(() => p.value.name.split('\\').pop() || p.value.name)
const channels = computed(() => {
  const more = p.value.channels.length - MAX_CHANNELS
  return `on ${p.value.channels.slice(0, MAX_CHANNELS).join(', ')}${more > 0 ? ` and ${more} more` : ''}`
})
const problems = computed(() => broadcastProblems(p.value))
const data = computed(() => (p.value.encrypted ? '' : p.value.data.slice(0, 300)))
const facts = computed(() => {
  const { socket_id: socket, batch_size: batch, library, upstream } = p.value
  return [
    socket && `except socket ${socket}`,
    batch && `batch of ${batch}`,
    library,
    upstream && (upstream.error ? 'forward failed' : `forwarded: ${upstream.status ?? '?'}, ${upstream.time_ms} ms`)
  ].filter(Boolean)
})
</script>

<template>
  <PreviewCard
    :event="event"
    :title="shortName"
    :subtitle="channels"
  >
    <ul
      v-if="problems.length"
      class="bc-card__problems"
    >
      <li
        v-for="x in problems"
        :key="x.text"
        class="bc-card__problem"
        :class="`bc-card__problem--${x.tone}`"
      >
        <IconSvg
          class="bc-card__icon"
          :name="PROBLEM_ICON[x.tone]"
          size="xs"
        />{{ x.text }}
      </li>
    </ul>

    <code
      v-if="data"
      class="bc-card__data"
    ><HighlightText :text="data" /></code>

    <template
      v-if="facts.length"
      #facts
    >
      <span
        v-for="fact in facts"
        :key="String(fact)"
        class="bc-card__fact"
      >{{ fact }}</span>
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.bc-card__problems {
  margin-top: 5px;
}

.bc-card__problem {
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.bc-card__problem--error {
  color: var(--err);
}

.bc-card__problem--warning {
  color: var(--warn);
}

.bc-card__icon {
  display: inline-block;
  margin-right: 5px;
  vertical-align: -1px;
}

.bc-card__data {
  @apply font-mono line-clamp-2;

  margin-top: 5px;
  color: var(--text-2);
  font-size: 12px;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}

.bc-card__fact {
  overflow-wrap: anywhere;
}
</style>
