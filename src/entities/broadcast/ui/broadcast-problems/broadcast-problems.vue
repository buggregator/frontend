<script lang="ts" setup>
import { computed } from 'vue'
import { EventNote } from '@/shared/ui'
import { broadcastProblems } from '../../lib/payload'
import type { BroadcastPayload } from '../../types'

// What a real Pusher or Reverb would drop or refuse, said in the event itself.
const props = defineProps<{ payload: BroadcastPayload }>()

const TONES = { error: 'err', warning: 'warn', info: 'info' } as const
const problems = computed(() => broadcastProblems(props.payload))
</script>

<template>
  <ul
    v-if="problems.length"
    class="bc-problems"
  >
    <li
      v-for="p in problems"
      :key="p.text"
      :class="`bc-problems__item--${p.tone}`"
    >
      <EventNote :tone="TONES[p.tone]">
        <span class="sr-only">{{ p.tone }}: </span>{{ p.text }}
      </EventNote>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.bc-problems {
  display: grid;
  gap: 6px;
}
</style>
