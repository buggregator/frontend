<script lang="ts" setup>
import { useElementSize } from '@vueuse/core'
import { computed, inject, ref } from 'vue'
import { useRoute } from 'vue-router'
import { usePane } from '@/shared/lib/shell'
import { APP_HEADER_TOOLBAR_ID, HeaderCount, IconSvg } from '@/shared/ui'
import { PauseButton } from '@/shared/ui/pause-button'
import type { PageFrameProps } from '../page-frame'
import { DESK } from './desk-context'
import DeskTabs from './desk-tabs.vue'

// The sheet on the right: what is opened from the list, or a page of the whole
// width. Its title and actions, the page's own second line, the page.
const props = defineProps<PageFrameProps>()
const route = useRoute()
const pane = usePane()
const desk = inject(DESK)
const isDetail = computed(() => pane?.name === 'detail')
// By the pane, not the window: the list beside it can be pulled wide. Not a
// container query: floating-ui takes a query container for the origin of menus.
const headEl = ref<HTMLElement | null>(null)
const { width } = useElementSize(headEl, undefined, { box: 'border-box' })
const isNarrow = computed(() => isDetail.value && (!!desk?.isPhone.value || (width.value > 0 && width.value < 640)))
// A page whose h1 is its own says so with an empty heading.
const tag = computed(() => (props.heading === '' ? 'p' : 'h1'))
</script>

<template>
  <div class="desk-sheet" :class="{ 'desk-sheet--full': !isDetail }">
    <header v-if="!headless" ref="headEl" class="desk-sheet__head app-header" :class="{ 'desk-sheet__head--narrow': isNarrow }">
      <button
        v-if="isDetail && desk?.isPhone.value"
        type="button"
        class="desk-icon"
        title="Back to the list"
        aria-label="Back to the list"
        data-test="desk-back"
        @click="desk.back()"
      >
        <IconSvg name="arrow-left" />
      </button>
      <component :is="tag" class="desk-sheet__title" :title="titleHint">{{ title }}</component>
      <HeaderCount v-if="count" :shown="count.shown" :total="count.total" />
      <slot name="title" />
      <DeskTabs v-if="!isDetail" :key="String(route.name)" />
      <div class="desk-sheet__actions">
        <PauseButton v-if="!isDetail" />
        <slot name="controls" />
        <template v-if="isDetail">
          <button type="button" class="desk-icon" title="Previous (K)" aria-label="Previous in the list" @click="desk?.step(-1)">
            <IconSvg class="desk-sheet__up" name="chevron-down" />
          </button>
          <button type="button" class="desk-icon" title="Next (J)" aria-label="Next in the list" @click="desk?.step(1)">
            <IconSvg name="chevron-down" />
          </button>
        </template>
      </div>
    </header>
    <!-- Filled by the page's parts (HeaderToolbarPortal). -->
    <div v-if="toolbar" :id="APP_HEADER_TOOLBAR_ID" class="desk-sheet__line" data-test="app-header-toolbar" />
    <main id="main-content" class="desk-sheet__main" tabindex="-1"><slot /></main>
  </div>
</template>

<style lang="scss">
.desk-sheet {
  display: flex;
  flex: 1;
  height: 100%;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 14px 0 0;
  background: var(--desk-sheet);
}

.desk-sheet--full {
  margin-left: 8px;
}

.desk-sheet__head {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 48px;
  padding: 0 12px 0 18px;

  .header-count {
    margin-left: 0;
  }
}

.desk-sheet__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 17px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: -0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.desk-sheet__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.desk-sheet__up {
  transform: rotate(180deg);
}

.desk-sheet__line {
  display: flex;
  flex: none;
  align-items: center;
  min-width: 0;
  padding: 0 18px 8px;
  overflow-x: auto;
  border-bottom: 1px solid var(--edge);
  scrollbar-width: none;

  &:empty {
    display: none;
  }
}

.desk-sheet__main {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  scrollbar-color: var(--line) transparent;

  &:focus {
    outline: none;
  }

  &:focus-visible {
    box-shadow: inset 0 0 0 2px var(--focus);
  }

  .filter-bar {
    border-color: var(--edge);
    background: var(--desk-sheet);
  }
}

@media (max-width: 700px) {
  .desk-sheet {
    margin: 0;
    border-radius: 0;
  }

  .desk-sheet__head {
    flex-wrap: wrap;
    min-height: 52px;
    padding: 0 8px 0 10px;

    .header-word {
      display: none;
    }

    .desk-icon {
      min-width: 40px;
      height: 40px;
    }
  }

  .desk-sheet__title {
    flex: 1;
  }

  .desk-sheet__line {
    padding: 0 10px 8px;
  }
}

// Beside its buttons a name would keep three letters: a line of its own.
.desk-sheet__head--narrow {
  flex-wrap: wrap;

  .desk-sheet__title {
    flex: 0 0 100%;
    order: 1;
    padding-bottom: 4px;
  }
}

@media (min-width: 701px) {
  .desk-sheet__head--narrow {
    padding-top: 8px;
  }
}

@media (max-width: 700px) {
  .desk-sheet__head--narrow .desk-sheet__title {
    padding: 0 8px 4px;
  }
}
</style>
