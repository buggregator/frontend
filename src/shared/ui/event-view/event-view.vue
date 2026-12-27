<script lang="ts" setup>
import { computed, ref } from 'vue'
import { formatDate, isValidDate, toDate } from '../../lib/formats/date-time'
import { BreakableName } from '../breakable-name'
import { EventTabs } from '../event-tabs'
import { EventTile } from '../event-tile'
import type { TabItem } from '../tabs'
import { useExtraSections } from './extra-sections'
import { provideSectionTabs } from './section-tabs'
import type { EventSection } from './types'

// The page of one event, the same for every type: what it is, then its parts.
type Props = {
  type: string
  title: string
  subtitle?: string
  // When it happened, at the end of the facts.
  date?: Date | null
  sections: EventSection[]
  tabsLabel?: string
  // The open tab is in the address (#raw), so a link opens it.
  urlFragment?: boolean
  // The main parts stand one under another, without tabs: for a type that is
  // not in `tabbed-types.ts` (its page header has no second row).
  stacked?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: '',
  date: null,
  tabsLabel: 'Event sections',
  urlFragment: false,
  stacked: false
})

const time = computed(() => {
  const at = toDate(props.date)
  return isValidDate(at) ? { text: formatDate(at), iso: at.toISOString() } : null
})

const all = useExtraSections(() => props.sections)
const at = (place: EventSection['place']) => all.value.filter((s) => s.place === place)
const top = computed(() => at('top'))
const main = computed(() => at('main'))
const side = computed(() => at('side'))

const tabs = computed<TabItem[]>(() =>
  main.value.map(({ id, label, count }) => ({ id, label, count }))
)

const openId = ref('')
const eventTabs = ref<InstanceType<typeof EventTabs> | null>(null)
provideSectionTabs({ openId, open: (id) => eventTabs.value?.open(id) })
</script>

<template>
  <article class="event-view">
    <!-- What has to be read before anything else. -->
    <slot name="note" />

    <header class="event-view__head">
      <EventTile
        class="event-view__tile"
        :type="type"
        size="l"
      />
      <div class="event-view__about">
        <h2 class="event-view__title">
          <slot name="title">
            <BreakableName :name="title" />
          </slot>
        </h2>
        <slot name="subtitle">
          <p
            v-if="subtitle"
            class="event-view__subtitle"
          >
            {{ subtitle }}
          </p>
        </slot>
        <div
          v-if="$slots.facts || time"
          class="event-view__facts"
        >
          <slot name="facts" />
          <time
            v-if="time"
            class="event-view__time"
            :datetime="time.iso"
          >{{ time.text }}</time>
        </div>
        <div
          v-if="$slots.actions"
          class="event-view__facts"
        >
          <slot name="actions" />
        </div>
      </div>
    </header>

    <div
      class="event-view__cols"
      :class="{ 'event-view__cols--side': side.length }"
    >
      <div class="event-view__main">
        <component
          :is="section.component"
          v-for="section in top"
          :key="section.id"
          class="event-view__top"
          v-bind="section.props"
        />

        <div
          v-if="stacked"
          class="event-view__stack"
        >
          <component
            :is="section.component"
            v-for="section in main"
            :key="section.id"
            v-bind="section.props"
          />
        </div>

        <!-- A part that was opened stays, hidden: its scroll and what is unfolded
             in it survive a switch. A lazy one is there only while it is open. -->
        <EventTabs
          v-else-if="main.length"
          ref="eventTabs"
          v-slot="{ tab }"
          :tabs="tabs"
          :label="tabsLabel"
          :url-fragment="urlFragment"
          @change="openId = $event"
        >
          <template
            v-for="section in main"
            :key="section.id"
          >
            <div
              v-if="!section.lazy || tab === section.id"
              v-show="tab === section.id"
              :data-section="section.id"
            >
              <component
                :is="section.component"
                v-bind="section.props"
              />
            </div>
          </template>
        </EventTabs>
      </div>

      <aside
        v-if="side.length"
        class="event-view__side"
        aria-label="More about the event"
      >
        <component
          :is="section.component"
          v-for="section in side"
          :key="section.id"
          v-bind="section.props"
        />
      </aside>
    </div>
  </article>
</template>

<style lang="scss" scoped>
.event-view {
  // Text for screen readers is placed inside the page, not below the window.
  position: relative;
  container: event-view / inline-size;
  padding: 18px 24px 64px;
  color: var(--text);
}

.event-view__main {
  min-width: 0;
}

.event-view__top {
  margin-bottom: 12px;
}

.event-view__head {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.event-view__about {
  flex: 1;
  min-width: 0;
}

.event-view__title {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}

.event-view__subtitle {
  @apply font-mono;

  margin-top: 3px;
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.event-view__facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 9px;
}

.event-view__time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.event-view__cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  margin-top: 16px;
}

.event-view__stack,
.event-view__side {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

@container event-view (min-width: 850px) {
  .event-view__cols--side {
    grid-template-columns: minmax(0, 1fr) 312px;
  }
}

@container event-view (max-width: 640px) {
  .event-view__tile {
    display: none;
  }

  .event-view__title {
    font-size: 20px;
  }
}
</style>
