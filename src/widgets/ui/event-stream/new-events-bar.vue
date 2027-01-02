<script lang="ts" setup>
import { computed } from 'vue'
import { wordOf } from '@/shared/lib/formats/count-text'
import { EventTypes, type ServerEvent } from '@/shared/types'
import { EventTile, IconSvg } from '@/shared/ui'
import { plural } from './fold-lines'

// Over the list: what came while it stood still, a click lets it in.
const props = defineProps<{ events: ServerEvent<unknown>[] }>()
const emit = defineEmits<{ show: [] }>()

const MOST = 4
const types = computed(() => {
  const counts = new Map<string, number>()
  for (const { type } of props.events) counts.set(type, (counts.get(type) ?? 0) + 1)
  // Errors first, they are what one waits for.
  return [...counts]
    .sort(([a, x], [b, y]) => Number(b === EventTypes.Sentry) - Number(a === EventTypes.Sentry) || y - x)
    .slice(0, MOST)
})
</script>

<template>
  <button
    type="button"
    class="new-bar"
    title="Show the new events (N)"
    data-test="new-events-bar"
    @click="emit('show')"
  >
    <IconSvg
      name="arrow-up"
      size="xs"
    />
    <b role="status">{{ events.length.toLocaleString('en-US') }} new {{ wordOf(events.length, 'event') }}</b>
    <span
      v-for="[type, count] in types"
      :key="type"
      class="new-bar__type"
      :title="plural(type)"
    ><EventTile
      class="new-bar__tile"
      :type="type"
      :hot="type === EventTypes.Sentry"
      size="s"
    />{{ count }}<span class="sr-only"> {{ plural(type) }}</span></span>
  </button>
</template>

<style lang="scss" scoped>
.new-bar {
  display: flex;
  flex: none;
  align-items: center;
  align-self: center;
  --bar: var(--action, rgb(var(--blue-600)));

  gap: 9px;
  max-width: calc(100% - 16px);
  height: 32px;
  margin: 6px 8px;
  padding: 0 14px 0 10px;
  overflow: hidden;
  border-radius: 16px;
  background: var(--bar);
  color: #fff;
  font-size: 12.5px;
  white-space: nowrap;

  &:hover {
    background: color-mix(in srgb, var(--bar) 88%, #000);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.new-bar__type {
  @apply font-mono;

  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
}

// On the blue ground the colours of the types cannot be told apart.
.new-bar__tile:not(.event-tile--hot) {
  background: rgb(255 255 255 / 18%);
  color: #fff;
}
</style>
