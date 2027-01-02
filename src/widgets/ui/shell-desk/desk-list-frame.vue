<script lang="ts" setup>
import { defineAsyncComponent, inject, watch } from 'vue'
import { usePane } from '@/shared/lib/shell'
import { AppButton } from '@/shared/ui'
import { provideHeaderToolbarId } from '@/shared/ui/app-header'
import type { PageFrameProps } from '../page-frame'
import { DESK, LIST_TOOLBAR_ID } from './desk-context'
import DeskLive from './desk-live.vue'
import DeskTabs from './desk-tabs.vue'

// A page in the left pane: the tabs of its word, its filters and rows, and at
// the bottom the live control with the actions of the list.
const props = defineProps<PageFrameProps>()
// Not a part of the first load: only a stream has it.
const FollowSwitch = defineAsyncComponent(() => import('../event-stream/follow-switch.vue'))
const desk = inject(DESK)
const list = usePane()?.list
provideHeaderToolbarId(LIST_TOOLBAR_ID)
watch(
  () => !!props.headless,
  (headless) => {
    if (desk) desk.isHeadless.value = headless
  },
  { immediate: true }
)
</script>

<template>
  <div class="desk-list">
    <!-- Its word in the menu says it to the eye. -->
    <component
      :is="desk?.hasDetail.value ? 'h2' : 'h1'"
      class="sr-only"
    >
      {{ heading || title }}
    </component>
    <div
      v-if="!headless"
      class="desk-list__tabs"
    >
      <DeskTabs />
    </div>
    <div
      v-if="toolbar"
      :id="LIST_TOOLBAR_ID"
      class="desk-list__tabs"
    />
    <div
      class="desk-list__body"
      data-scroller
    >
      <slot />
    </div>
    <div
      v-if="!headless"
      class="desk-list__foot"
    >
      <DeskLive />
      <FollowSwitch
        v-if="list?.canFollow"
        class="desk-list__follow"
      />
      <span
        v-if="!desk?.isPhone.value"
        class="desk-list__keys"
        aria-hidden="true"
      >
        <kbd>J</kbd> <kbd>K</kbd> next
      </span>
      <div class="desk-list__actions">
        <AppButton
          v-if="desk && list?.canBeWide && !desk.isPhone.value"
          icon="fullscreen"
          icon-only
          variant="quiet"
          size="sm"
          :pressed="desk.isWide.value"
          :label="desk.isWide.value ? 'Beside the open event (W)' : 'Wide list (W)'"
          data-test="desk-wide"
          @click="desk.toggleWide()"
        />
        <slot name="controls" />
      </div>
    </div>
  </div>
</template>

<style lang="scss">
.desk-list {
  display: flex;
  height: 100%;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.desk-list__tabs {
  display: flex;
  flex: none;
  min-width: 0;
  padding: 0 4px 8px 12px;
  overflow-x: auto;
  scrollbar-width: none;

  &:empty,
  &:not(:has(*)) {
    display: none;
  }
}

.desk-list__body {
  // Holds the hidden words of the rows: outside they would stretch the page.
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  // The filters stay on top of the rows.
  scroll-padding: 44px 0 6px;
  scrollbar-color: var(--line) transparent;
  scrollbar-width: thin;

  // The page is as wide as a phone: its filters are one line that scrolls.
  .filter-bar.filter-bar {
    flex-wrap: nowrap;
    height: auto;
    padding: 2px 4px 9px 12px;
    overflow-x: auto;
    border: 0;
    background: var(--page);
    scrollbar-width: none;
  }

  .filter-bar .filter-bar__search.filter-bar__search {
    flex: 1 0 150px;
    width: auto;
  }

  .filter-bar .filter-bar__line {
    flex: none;
    margin: 0;
    padding: 0;
    overflow: visible;
  }

  .filter-bar .filter-bar__end {
    order: 1;
    margin: 0;
  }
}

// The tabs are over the list already.
.desk-list .events-list-page__phone-tabs {
  display: none;
}

.desk-list__foot {
  container: desk-foot / inline-size;
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
  height: 38px;
  padding: 0 4px 0 8px;
  color: var(--text-3);
  font-size: 12px;
  white-space: nowrap;

  kbd {
    padding: 0 5px;
    border-radius: 4px;
    background: var(--field);
    color: var(--text-2);
    font-family: inherit;
    font-size: 11px;
    line-height: 18px;
  }
}

.desk-list__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;

  // Icons alone; the names are in their hints.
  .header-word {
    display: none;
  }
}

// The hint goes first, then the end of the word beside the switch.
.desk-list__follow {
  min-width: 0;
  color: var(--text-2);

  > :last-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

@container desk-foot (max-width: 379px) {
  .desk-list__keys {
    display: none;
  }
}

@media (max-width: 700px) {
  .desk-list__foot {
    height: 48px;
  }

  .desk-list__body .filter-bar.filter-bar,
  .desk-list__tabs {
    padding-right: 10px;
    padding-left: 10px;
  }
}
</style>
