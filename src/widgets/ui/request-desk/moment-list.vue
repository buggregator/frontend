<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { formatMs } from '@/entities/sentry'
import { eventLink } from '@/shared/lib/event-link'
import { EventTile, IconSvg, type IconName } from '@/shared/ui'
import { SILENCE_MS, type Moment } from './moments'

// What a request did, by time: a line each, a click leads to its section.
const props = defineProps<{ moments: Moment[]; currentId?: string }>()

const ICONS: Record<string, IconName> = { queries: 'metrics', calls: 'arrow-right', jobs: 'queue', trace: 'trace' }

const route = useRoute()
const linkOf = ({ event, section }: Moment): RouteLocationRaw =>
  event ? eventLink({ type: event.type, uuid: event.id } as never) : { path: route.path, query: { ...route.query, section } }

const rows = computed(() =>
  props.moments.map((moment, i) => {
    const before = props.moments[i - 1]
    const quiet = before ? moment.at - before.at : 0
    return { moment, to: linkOf(moment), quiet: quiet >= SILENCE_MS ? formatMs(quiet) : '' }
  })
)
</script>

<template>
  <ol class="moments">
    <template
      v-for="{ moment, to, quiet } in rows"
      :key="moment.id"
    >
      <li
        v-if="quiet"
        class="moments__quiet"
      >
        {{ quiet }} later
      </li>
      <li>
        <RouterLink
          :to="to"
          class="moments__row"
          :class="{ 'moments__row--current': moment.id === currentId, 'moments__row--failed': moment.failed }"
          :aria-current="moment.id === currentId || undefined"
          data-test="moment"
        >
          <span class="moments__at">{{ formatMs(moment.at) }}</span>
          <EventTile
            v-if="moment.event"
            :type="moment.event.type"
            size="s"
          />
          <IconSvg
            v-else
            :name="ICONS[moment.section] ?? 'monolog'"
            size="sm"
            class="moments__icon"
          />
          <span
            class="moments__title"
            :class="{ 'moments__title--failed': moment.failed }"
          >{{ moment.title }}<span
            v-if="moment.failed"
            class="sr-only"
          >, failed</span></span>
          <span
            v-if="moment.took"
            class="moments__took"
          >{{ formatMs(moment.took) }}</span>
        </RouterLink>
      </li>
    </template>
  </ol>
</template>

<style lang="scss" scoped>
.moments {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.moments__row {
  display: grid;
  grid-template-columns: 52px 20px minmax(0, 1fr) auto;
  gap: 0 8px;
  align-items: start;
  padding: 4px 6px;
  border-radius: 6px;
  color: var(--text);
  font-size: 13px;
  line-height: 20px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.moments__row--current {
  background: var(--field);

  &.moments__row--failed {
    background: var(--err-bg);
  }
}

.moments__at,
.moments__took {
  @apply font-mono;

  color: var(--text-2);
  font-size: 11.5px;
  white-space: nowrap;
}

.moments__at {
  text-align: right;
}

.moments__icon {
  justify-self: center;
  margin-top: 3px;
  color: var(--text-3);
}

.moments__title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.moments__title--failed {
  color: var(--err);
}

.moments__quiet {
  padding: 2px 6px 2px 66px;
  color: var(--text-3);
  font-size: 12px;
}
</style>
