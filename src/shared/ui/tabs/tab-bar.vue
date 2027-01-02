<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useEdgeFades } from '../../lib/use-edge-fades'
import { useRovingTabs, type RovingActivation } from '../../lib/use-roving-tabs'
import { IconSvg } from '../icon-svg'
import { tabIdOf, type TabItem } from './types'

// The kit's tabs (#6628), drawn as a track (design #6737 A).
// - default: role="tablist", ← → Home End; an arrow selects the tab it moves
//   to (activation "automatic"), "manual" waits for Enter or Space;
// - as="link": a <nav> of router links, the current one aria-current="page".
// Too many tabs scroll sideways: an edge fades where more hide, and the
// selected tab is scrolled into view when it is hidden.
type Props = {
  tabs: TabItem[]
  // The selected tab: v-model, or `current` with @select.
  modelValue?: string
  current?: string
  // The name of the tab list for a screen reader.
  label: string
  // The element showing the selected tab (role="tabpanel"); its
  // aria-labelledby is `tabIdOf(panelId, selected)`.
  panelId?: string
  as?: 'tabs' | 'link'
  activation?: RovingActivation
  size?: 'md'
  variant?: 'track'
  // data-test of a tab: `${testPrefix}${id}`.
  testPrefix?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  current: undefined,
  panelId: undefined,
  as: 'tabs',
  activation: 'automatic',
  size: 'md',
  variant: 'track',
  testPrefix: 'tab-'
})
const emit = defineEmits<{ 'update:modelValue': [id: string]; select: [id: string] }>()

const selected = computed(() => props.modelValue ?? props.current)

const select = (tab: TabItem) => {
  if (tab.disabled || tab.id === selected.value) return
  emit('update:modelValue', tab.id)
  emit('select', tab.id)
}

const list = ref<HTMLElement | null>(null)

const { tabindexOf, onKeydown, focusCurrent } = useRovingTabs(list, {
  items: () => props.tabs,
  current: selected,
  activation: () => props.activation,
  onSelect: (id) => {
    const tab = props.tabs.find((t) => t.id === id)
    if (tab) select(tab)
  }
})

const { fadeStyle } = useEdgeFades(list, () => props.tabs)

// The selected tab is scrolled into view only when (part of) it is hidden,
// past the edge fade: a click on a visible tab does not make the row jump.
const FADE = 24
const openTab = () => list.value?.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]')
const reveal = (smooth: boolean) => {
  const el = list.value
  const tab = openTab()
  if (!el || !tab || el.scrollWidth <= el.clientWidth) return
  const start = tab.offsetLeft - el.scrollLeft
  const end = start + tab.offsetWidth
  let left: number | null = null
  if (start < FADE && el.scrollLeft > 0) left = tab.offsetLeft - FADE
  else if (end > el.clientWidth - FADE) left = tab.offsetLeft + tab.offsetWidth - el.clientWidth + FADE
  if (left === null) return
  el.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' })
}

onMounted(() => nextTick(() => reveal(false)))
watch([selected, () => props.tabs.length], () => nextTick(() => reveal(true)))
// A number that comes later moves the tabs too: the open one stays in sight, but
// a row that a person scrolled away from it is left alone.
const isInSight = () => {
  const el = list.value
  const tab = openTab()
  if (!el || !tab) return false
  return tab.offsetLeft >= el.scrollLeft && tab.offsetLeft + tab.offsetWidth <= el.scrollLeft + el.clientWidth
}
watch(() => props.tabs.map(({ count }) => count ?? '').join(), () => {
  // Asked before the row is drawn anew.
  if (isInSight()) nextTick(() => reveal(true))
})

defineExpose({ focusSelected: focusCurrent })
</script>

<template>
  <div
    class="ui-tabs"
    data-test="tabs"
  >
    <nav
      v-if="as === 'link'"
      ref="list"
      class="ui-tabs__track"
      :style="fadeStyle"
      :aria-label="label"
    >
      <RouterLink
        v-for="tab in tabs"
        :key="tab.id"
        :to="tab.to ?? ''"
        class="ui-tabs__tab"
        :class="{ 'ui-tabs__tab--on': tab.id === selected }"
        :aria-current="tab.id === selected ? 'page' : undefined"
        :data-test="`${testPrefix}${tab.id}`"
      >
        <slot
          name="icon"
          :tab="tab"
        >
          <IconSvg
            v-if="tab.icon"
            :name="tab.icon"
            class="ui-tabs__icon"
          />
        </slot>
        {{ tab.label }}
        <span
          v-if="tab.count != null"
          class="ui-tabs__count"
        >{{ tab.count }}</span>
      </RouterLink>
    </nav>

    <div
      v-else
      ref="list"
      class="ui-tabs__track"
      :style="fadeStyle"
      role="tablist"
      :aria-label="label"
      @keydown="onKeydown"
    >
      <button
        v-for="tab in tabs"
        :id="panelId ? tabIdOf(panelId, tab.id) : undefined"
        :key="tab.id"
        type="button"
        role="tab"
        class="ui-tabs__tab"
        :class="{ 'ui-tabs__tab--on': tab.id === selected }"
        :aria-selected="tab.id === selected"
        :aria-controls="panelId"
        :aria-disabled="tab.disabled || undefined"
        :tabindex="tabindexOf(tab.id)"
        :data-test="`${testPrefix}${tab.id}`"
        @click="select(tab)"
      >
        <slot
          name="icon"
          :tab="tab"
        >
          <IconSvg
            v-if="tab.icon"
            :name="tab.icon"
            class="ui-tabs__icon"
          />
        </slot>
        {{ tab.label }}
        <span
          v-if="tab.count != null"
          class="ui-tabs__count"
          :class="{ 'ui-tabs__count--failed': tab.failed }"
        >{{ tab.count }}</span><span
          v-if="tab.failed"
          class="sr-only"
        >, failed</span>
      </button>
    </div>

    <div
      v-if="$slots.info"
      class="ui-tabs__info"
    >
      <slot name="info" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/seg-tokens' as seg;

.ui-tabs {
  @include seg.tokens;

  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
}

.ui-tabs__track {
  // What `reveal` measures the tabs from.
  position: relative;
  @include seg.track;

  min-width: 0;
  padding: var(--tabs-pad, 2px);
  background: var(--tabs-bg, var(--seg-bg));
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.ui-tabs__tab {
  @include seg.item;

  height: var(--tabs-h, 28px);

  &:hover {
    background: var(--tabs-hover, var(--seg-hover));
  }

  // The track scrolls, so it clips: the ring stays inside it.
  &:focus-visible {
    outline-offset: var(--tabs-ring, 0);
  }

  @media (max-width: 639px) {
    height: var(--tabs-h-phone, 38px);
  }
}

.ui-tabs__tab--on {
  @include seg.item-on;
}

.ui-tabs__icon,
.ui-tabs__tab :slotted(svg) {
  @include seg.icon;
}

.ui-tabs__count {
  @include seg.count;

  .ui-tabs__tab--on & {
    color: var(--seg-on-text);
  }
}

.ui-tabs__count.ui-tabs__count--failed {
  color: var(--err);
}

.ui-tabs__info {
  display: none;
  align-items: center;
  gap: 0.75rem;
  margin-left: auto;
  flex: none;
  font-size: 12px;
  white-space: nowrap;
  color: var(--seg-text);

  @media (min-width: 640px) {
    display: flex;
  }
}
</style>
