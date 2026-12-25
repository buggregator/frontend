<script lang="ts" setup>
import { ref, computed, nextTick, watch } from 'vue'
import { formatDate, isValidDate, toDate } from '@/shared/lib/formats/date-time'
import { shortcutFor } from '@/shared/lib/shortcuts'
import { AppButton, CodeSnippet, SectionCard, SegmentedControl } from '@/shared/ui'
import type { SentryBreadcrumb } from '../../types'

type Props = {
  breadcrumbs?: SentryBreadcrumb[]
}

const props = withDefaults(defineProps<Props>(), {
  breadcrumbs: () => [] as SentryBreadcrumb[]
})

type Shown = 'all' | 'errors'
const shown = ref<Shown>('all')
const isError = (b: SentryBreadcrumb) => ['error', 'fatal'].includes(String(b.level).toLowerCase())
const errors = computed(() => props.breadcrumbs.filter(isError))
const crumbs = computed(() => (shown.value === 'errors' ? errors.value : props.breadcrumbs))
// What the name does not say: the type beside a category, and the level.
const moreOf = (b: SentryBreadcrumb) =>
  [b.category && b.type !== 'default' && b.type !== b.category && b.type, b.level].filter(Boolean).join(', ')
const views = computed(() => [
  { value: 'all' as const, label: 'All' },
  { value: 'errors' as const, label: 'Errors', count: errors.value.length }
])

const selectedIndex = ref<number | null>(null)

const hasPrev = computed(() => selectedIndex.value !== null && selectedIndex.value > 0)
const hasNext = computed(
  () => selectedIndex.value !== null && selectedIndex.value < crumbs.value.length - 1
)

function select(index: number) {
  selectedIndex.value = selectedIndex.value === index ? null : index
}

function prev() {
  if (hasPrev.value) {
    selectedIndex.value = selectedIndex.value! - 1
    scrollToSelected()
  }
}

function next() {
  if (hasNext.value) {
    selectedIndex.value = selectedIndex.value! + 1
    scrollToSelected()
  }
}

function onKeydown(e: KeyboardEvent) {
  if (selectedIndex.value === null) return

  // Keys come from the shortcut registry (group «sentry-breadcrumbs»).
  const id = shortcutFor('sentry-breadcrumbs', e.key)
  if (id === 'crumbs-prev') {
    e.preventDefault()
    prev()
  } else if (id === 'crumbs-next') {
    e.preventDefault()
    next()
  } else if (id === 'crumbs-close') {
    selectedIndex.value = null
  }
}

function scrollToSelected() {
  nextTick(() => {
    const el = document.querySelector('.breadcrumbs__row--selected')
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
}

watch(
  crumbs,
  () => {
    selectedIndex.value = null
  }
)

// Unix seconds in most SDKs, an RFC 3339 string in sentry-go (#7098).
const crumbTime = (timestamp?: number | string): string => {
  if (!timestamp) return ''
  const time = toDate(typeof timestamp === 'number' ? timestamp * 1000 : timestamp)
  return isValidDate(time) ? formatDate(time, 'HH:mm:ss.SSS') : ''
}
</script>

<template>
  <SectionCard
    title="What happened before"
    :count="crumbs.length"
    class="breadcrumbs"
    tabindex="0"
    flush
    @keydown="onKeydown"
  >
    <template #actions>
      <template v-if="selectedIndex !== null">
        <span class="breadcrumbs__nav-position">{{ selectedIndex + 1 }} / {{ crumbs.length }}</span>
        <AppButton
          size="sm"
          variant="quiet"
          icon="chevron-up"
          icon-only
          label="Previous breadcrumb"
          :disabled="!hasPrev"
          @click="prev"
        />
        <AppButton
          size="sm"
          variant="quiet"
          icon="chevron-down"
          icon-only
          label="Next breadcrumb"
          :disabled="!hasNext"
          @click="next"
        />
      </template>
      <SegmentedControl
        v-if="errors.length"
        v-model="shown"
        size="sm"
        label="Which breadcrumbs"
        :options="views"
      />
    </template>

    <ol>
      <li
        v-for="(b, i) in crumbs"
        :key="i"
        class="breadcrumbs__row"
        :class="{ 'breadcrumbs__row--selected': selectedIndex === i }"
        @click="select(i)"
      >
        <time class="breadcrumbs__time">{{ crumbTime(b.timestamp) }}</time>
        <span
          class="breadcrumbs__kind"
          :class="`breadcrumbs__kind--${String(b.level || 'info').toLowerCase()}`"
        >{{ b.category || b.type }}<small
          v-if="moreOf(b)"
          class="breadcrumbs__more"
        >{{ moreOf(b) }}</small></span>
        <div class="breadcrumbs__what">
          <p v-if="b.message">
            {{ b.message }}
          </p>
          <CodeSnippet
            v-if="b.data"
            class="breadcrumbs__data"
            language="json"
            :code="b.data"
          />
        </div>
      </li>
    </ol>
  </SectionCard>
</template>

<style lang="scss" scoped>
.breadcrumbs {
  container-type: inline-size;

  &:focus-visible {
    outline: 2px solid var(--focus);
  }
}

.breadcrumbs__nav-position {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
}

.breadcrumbs__row {
  @apply font-mono;

  display: grid;
  grid-template-columns: 92px 110px minmax(0, 1fr);
  gap: 10px;
  padding: 7px 14px;
  font-size: 12px;
  line-height: 1.6;
  cursor: pointer;

  & + & {
    border-top: 1px solid var(--edge);
  }

  &:hover {
    background: var(--field);
  }
}

.breadcrumbs__row--selected,
.breadcrumbs__row--selected:hover {
  background: var(--chosen);
}

.breadcrumbs__time {
  color: var(--text-3);
}

.breadcrumbs__kind {
  color: var(--info);
  overflow-wrap: anywhere;
}

.breadcrumbs__more {
  display: block;
  font-size: 11px;
}

.breadcrumbs__kind--debug {
  color: var(--text-3);
}

.breadcrumbs__kind--warning {
  color: var(--warn);
}

.breadcrumbs__kind--error,
.breadcrumbs__kind--fatal {
  color: var(--err);
}

.breadcrumbs__what {
  min-width: 0;
  overflow-wrap: anywhere;
}

.breadcrumbs__data {
  overflow: hidden;
  border-radius: 6px;

  p + & {
    margin-top: 6px;
  }
}

@container (max-width: 560px) {
  .breadcrumbs__row {
    grid-template-columns: 92px minmax(0, 1fr);
  }

  .breadcrumbs__what {
    grid-column: 1 / -1;
  }
}
</style>
