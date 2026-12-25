<script lang="ts" setup>
import { computed } from 'vue'
import { PAGES_SETTINGS } from '../../constants'
import { EventTypes } from '../../types'
import { IconSvg, type IconName } from '../icon-svg'

// The mark of an event. Its shape says what kind of thing happened, its colour
// which type it is: a beetle broke, a circle took time, an arrow went over the
// network, a bubble is a message to a person, a block is data, a plate a log line.
// `hot`: nobody has opened it yet, look here.
type Props = {
  type: string
  size?: 's' | 'm' | 'l'
  hot?: boolean
}

const props = withDefaults(defineProps<Props>(), { size: 'm' })

const SHAPES: Partial<Record<string, string>> = {
  [EventTypes.Sentry]: 'beetle',
  [EventTypes.Csp]: 'beetle',
  [EventTypes.Profiler]: 'circle',
  [EventTypes.Inspector]: 'circle',
  [EventTypes.XdebugTrace]: 'circle',
  [EventTypes.HttpDump]: 'arrow',
  [EventTypes.Broadcast]: 'arrow',
  [EventTypes.Smtp]: 'bubble',
  [EventTypes.Sms]: 'bubble',
  [EventTypes.Monolog]: 'plate',
  trace: 'circle',
  cron: 'circle',
  queue: 'circle',
  chat: 'bubble',
  feedback: 'bubble'
}
// Not feed events, but rows of a list too.
const ICONS: Partial<Record<string, IconName>> = {
  [EventTypes.Sentry]: 'errors',
  trace: 'trace',
  cron: 'cron',
  queue: 'queue',
  chat: 'llm',
  feedback: 'feedback'
}

const shape = computed(() => SHAPES[props.type] ?? 'block')
const icon = computed(
  () => ICONS[props.type] ?? PAGES_SETTINGS[props.type as keyof typeof PAGES_SETTINGS]?.iconName ?? 'file'
)
</script>

<template>
  <span
    class="event-tile"
    :class="[`event-tile--${size}`, `event-tile--${shape}`, { 'event-tile--hot': hot }]"
    :style="{ '--type': `var(--type-${type}, var(--text-3))` }"
    :data-shape="shape"
    aria-hidden="true"
  >
    <IconSvg
      class="event-tile__icon"
      :name="icon"
    />
  </span>
</template>

<style lang="scss" scoped>
$arrow: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 31 28' preserveAspectRatio='none'%3E%3Cpath d='M5 0H20.5Q22.6 0 24 1.7L30.2 12Q31 14 30.2 16L24 26.3Q22.6 28 20.5 28H5Q0 28 0 23V5Q0 0 5 0Z'/%3E%3C/svg%3E");

.event-tile {
  --icon-accent: currentColor;
  // The side of the tile; the shapes are drawn from it.
  --t: 28px;

  display: grid;
  flex: none;
  place-items: center;
  width: var(--t);
  height: var(--t);
  border-radius: 6px;
  background: color-mix(in srgb, var(--type) 18%, var(--card));
  color: color-mix(in srgb, var(--type) 82%, var(--text));
}

.event-tile__icon {
  width: calc(var(--t) * 0.6);
  height: calc(var(--t) * 0.6);
}

.event-tile--s {
  --t: 20px;

  border-radius: 5px;
}

.event-tile--l {
  --t: 40px;

  border-radius: 9px;
}

.event-tile--beetle {
  height: calc(var(--t) * 1.075);
  border-radius: 22% 22% 46% 46% / 20% 20% 43% 43%;
}

.event-tile--circle {
  border-radius: 50%;
}

.event-tile--bubble {
  border-radius: 36% 36% 36% 7%;
}

.event-tile--plate {
  height: calc(var(--t) * 0.8);
}

.event-tile--arrow {
  width: calc(var(--t) * 1.1);
  margin-right: calc(var(--t) * -0.1);
  padding-right: calc(var(--t) * 0.17);
  border-radius: 0;
  mask: $arrow center / 100% 100% no-repeat;
}

.event-tile--hot {
  background: var(--accent);
  color: var(--on-accent);
}
</style>
