<script lang="ts" setup>
import { computed } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import { RouteName, type NormalizedEvent } from '@/shared/types'
import { EventTag, IconSvg, SectionCard } from '@/shared/ui'
import { formatCost } from '../../lib/metric-format'
import { changePercent, type DiffMetric } from '../../lib/profile-diff'
import { profileTitle } from '../../lib/profile-facts'
import type { Profiler, StatBoardCost } from '../../types'

// The two profiles beside each other: which they are and what each cost.
type Side = { id: string; event?: NormalizedEvent<Profiler>; totals?: StatBoardCost }
type Props = {
  before: Side
  after: Side
  metric: DiffMetric
}

const props = defineProps<Props>()

const read = ({ id, event, totals }: Side) => ({
  id,
  title: event ? profileTitle(event.payload) : id.slice(0, 8),
  version: event?.payload.tags?.version ? String(event.payload.tags.version) : '',
  time: event?.date ? formatDate(event.date) : '',
  value: totals ? formatCost(props.metric, totals[props.metric] || 0) : ''
})
const sides = computed(() => [
  { name: 'before', ...read(props.before) },
  { name: 'after', ...read(props.after) }
])

const change = computed(() => {
  const [before, after] = [props.before, props.after].map((s) => s.totals?.[props.metric] ?? null)
  if (before === null || after === null || before === after) return null
  const percent = changePercent(before, after)
  return {
    isLess: after < before,
    text: `${formatCost(props.metric, Math.abs(after - before))} ${after < before ? 'less' : 'more'}${percent && `, ${percent}`}`
  }
})
</script>

<template>
  <div class="compare-sides">
    <template
      v-for="(side, i) in sides"
      :key="side.name"
    >
      <IconSvg
        v-if="i"
        name="arrow-right"
        size="md"
        class="compare-sides__arrow"
      />
      <SectionCard :data-test="`compare-${side.name}`">
        <div class="compare-sides__head">
          <EventTag :tone="i ? 'info' : undefined">
            {{ side.name }}
          </EventTag>
          <RouterLink
            :to="{ name: RouteName.EventPage, params: { type: 'profiler', id: side.id } }"
            class="compare-sides__title"
          >
            {{ side.title }}
          </RouterLink>
          <EventTag v-if="side.version">
            {{ side.version }}
          </EventTag>
          <time class="compare-sides__time">{{ side.time }}</time>
        </div>
        <p class="compare-sides__value">
          <b v-if="side.value">{{ side.value }}</b>
          <EventTag
            v-if="i && change"
            :tone="change.isLess ? 'ok' : 'err'"
          >
            {{ change.text }}
          </EventTag>
        </p>
      </SectionCard>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.compare-sides {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}

.compare-sides__arrow {
  justify-self: center;
  color: var(--text-3);
}

.compare-sides__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}

.compare-sides__title {
  font-weight: 600;
  overflow-wrap: anywhere;

  &:hover {
    color: var(--link);
  }
}

.compare-sides__time {
  margin-left: auto;
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.compare-sides__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-height: 32px;
  margin-top: 4px;

  b {
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
}

@container event-view (max-width: 640px) {
  .compare-sides {
    grid-template-columns: minmax(0, 1fr);
  }

  .compare-sides__arrow {
    transform: rotate(90deg);
  }
}
</style>
