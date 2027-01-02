<script lang="ts" setup>
import { computed } from 'vue'
import { browserClock } from '@/shared/lib/formats/browser-time'
import { IconSvg } from '@/shared/ui'
import { delayText } from '../../lib/mock-format'
import { requestPath, withQuery } from '../../lib/mock-rule'
import type { MockRequestEvent } from '../../types'
import { MockBadge } from '../mock-badge'
import { MockNoMatch } from '../mock-no-match'
import { MockPath } from '../mock-path'

type Props = {
  event: MockRequestEvent
  ruleLabel?: string
  selected?: boolean
  fresh?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{ open: [event: MockRequestEvent] }>()

const mock = computed(() => props.event.payload.mock)
const path = computed(() =>
  withQuery(requestPath(props.event.payload.request.uri), props.event.payload.request.query)
)
const time = computed(() => browserClock(props.event.timestamp * 1000))
</script>

<template>
  <button
    type="button"
    class="mock-request-row"
    :class="{ 'mock-request-row--selected': selected, 'mock-request-row--fresh': fresh }"
    :aria-current="selected ? 'true' : undefined"
    @click="emit('open', event)"
  >
    <span class="mock-request-row__time">{{ time }}</span>
    <MockBadge :method="event.payload.request.method" />
    <MockPath
      class="mock-request-row__path"
      :path="path"
      truncate
    />
    <MockBadge :status="mock.status" />
    <span class="mock-request-row__rule">
      <template v-if="mock.matched"><IconSvg
        name="arrow-right"
        size="xs"
      /> {{ ruleLabel || mock.rule_name || 'rule' }}</template>
      <MockNoMatch v-else />
    </span>
    <span class="mock-request-row__delay">{{ mock.delay_ms ? delayText(mock.delay_ms) : '' }}</span>
  </button>
</template>

<style lang="scss" scoped>
.mock-request-row {
  @apply grid w-full items-center gap-x-3 gap-y-1 text-left;
  min-height: 34px;
  padding: 5px 14px;
  border-top: 1px solid var(--edge);

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  grid-template-columns: 4.5rem auto minmax(0, 1fr) auto minmax(0, 12rem) 3.5rem;

  @media (max-width: 639px) {
    grid-template-columns: auto minmax(0, 1fr) auto;

    .mock-request-row__time,
    .mock-request-row__delay {
      @apply hidden;
    }

    .mock-request-row__rule {
      grid-column: 1 / -1;
    }
  }
}

.mock-request-row--selected {
  background: var(--chosen);
}

.mock-request-row--fresh {
  animation: mock-request-row-fresh 1.6s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

@keyframes mock-request-row-fresh {
  from {
    background: var(--chosen);
  }
}

.mock-request-row__time,
.mock-request-row__delay {
  @apply font-mono whitespace-nowrap;
  color: var(--text-3);
  font-size: 12px;
}

.mock-request-row__delay {
  @apply text-right;
}

.mock-request-row__rule {
  @apply truncate;
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
