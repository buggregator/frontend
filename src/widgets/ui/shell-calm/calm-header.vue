<script lang="ts" setup>
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { APP_HEADER_TOOLBAR_ID, HeaderCount, IconSvg, Tabs } from '@/shared/ui'
import { PauseButton } from '@/shared/ui/pause-button'
import { useLiveState, useSidebarDrawer } from '../layout-sidebar'
import type { PageFrameProps } from '../page-frame'
import { calmHead, calmRules, calmSection } from './calm-layout'

// The header of «Calm»: the title with its count and the actions; under it one
// line, the tabs of the page. The filters of a list are its first line of
// content and look like that line too.
const props = defineProps<PageFrameProps>()

const route = useRoute()
const head = computed(() => calmHead(route, { title: props.title, crumbs: props.crumbs ?? [] }))
const section = computed(() => calmSection(route.name))
const rules = computed(() => calmRules(route))

// Only while the server updates itself.
const update = useServerUpdateStore()
const UpdatePill = defineAsyncComponent(() => import('../update-progress').then((m) => m.UpdatePill))
const UpdateTopline = defineAsyncComponent(() =>
  import('../update-progress').then((m) => m.UpdateTopline)
)

const drawer = useSidebarDrawer()
// The live control is in the hidden menu: the burger says when it is not live.
const live = useLiveState()
</script>

<template>
  <header class="calm-top app-header">
    <div class="calm-top__row" :class="{ 'calm-top__row--tabs': section?.place === 'title' }">
      <button
        type="button"
        class="calm-icon-button calm-top__burger"
        title="Open menu"
        :aria-label="live.isLive ? 'Open menu' : `Open menu, ${live.label.toLowerCase()}`"
        :aria-expanded="drawer.isOpen.value"
        data-test="sidebar-burger"
        @click="drawer.open($event.currentTarget)"
      >
        <IconSvg name="menu" />
        <span v-if="!live.isLive" class="calm-top__burger-dot" :class="`calm-menu__dot--${live.state}`" />
      </button>

      <nav v-if="head.crumbs.length" class="calm-top__crumbs" aria-label="Breadcrumb">
        <template v-for="crumb in head.crumbs" :key="crumb.label">
          <RouterLink v-if="crumb.to" :to="crumb.to" class="calm-top__crumb">{{ crumb.label }}</RouterLink>
          <span v-else class="calm-top__crumb">{{ crumb.label }}</span>
          <span class="calm-top__slash" aria-hidden="true">/</span>
        </template>
      </nav>
      <!-- A page with an h1 of its own says so with an empty heading. -->
      <component :is="heading === '' ? 'p' : 'h1'" class="calm-top__title" :title="titleHint">
        {{ head.title }}
      </component>
      <HeaderCount v-if="count" :shown="count.shown" :total="count.total" />
      <slot name="title" />

      <span class="calm-top__space" />
      <Tabs
        v-if="section?.place === 'title'"
        class="calm-top__tabs"
        as="link"
        :tabs="section.tabs"
        :current="String($route.name)"
        :label="head.title"
      />
      <div class="calm-top__actions">
        <UpdatePill v-if="update.isActive" />
        <PauseButton />
        <RouterLink v-if="rules" :to="{ name: rules }" class="action-btn" data-test="calm-rules">
          <IconSvg name="filter" class="action-btn__icon" />
          <span class="action-btn__text">Rules</span>
        </RouterLink>
        <slot name="controls" />
      </div>
    </div>

    <div v-if="section?.place === 'line'" class="calm-top__line">
      <Tabs as="link" :tabs="section.tabs" :current="String($route.name)" :label="head.title" />
    </div>
    <!-- Filled by the page's parts (HeaderToolbarPortal). -->
    <div v-if="toolbar" :id="APP_HEADER_TOOLBAR_ID" class="calm-top__line" data-test="app-header-toolbar" />
    <UpdateTopline v-if="update.isActive" />
  </header>
</template>

<style lang="scss">
.calm-top {
  position: relative;
  z-index: var(--z-header);
  flex: none;
}

.calm-top__row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 48px;
  padding: 0 16px;

  // The count sits closer to its title than the kit's margin has it.
  .header-count {
    margin-left: 0;
    border-radius: 5px;
    background: var(--field);
    color: var(--text-2);
  }
}

.calm-top__crumbs {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.calm-top__crumb {
  color: var(--text-3);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;

  &:is(a):hover {
    color: var(--text);
  }
}

.calm-top__slash {
  color: var(--text-3);
}

.calm-top__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calm-top__space {
  flex: 1;
}

.calm-top__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.calm-top__line {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 0 16px 8px;
  overflow-x: auto;
  border-bottom: 1px solid var(--edge);
  scrollbar-width: none;

  &:empty {
    display: none;
  }
}

.calm-top__burger.calm-top__burger {
  display: none;
}

.calm-top__burger-dot {
  position: absolute;
  top: 9px;
  right: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--page);
}

// The buttons a page puts here (.action-btn), as the kit's .btn.
.calm-top .action-btn.action-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  background: var(--field);
  color: var(--text);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;

  &:hover {
    background: var(--field-hover);
  }
}

.calm-top .action-btn.action-btn--danger:hover {
  background: var(--err-bg);
  color: var(--err);
}

.calm-top .action-btn__icon {
  width: 14px;
  height: 14px;
}

.calm-top .setup-help-btn {
  border-radius: 6px;
  background: none;
  color: var(--text-3);

  &:hover {
    background: var(--field);
    color: var(--text);
  }
}

@media (max-width: 700px) {
  .calm-top__row {
    height: 52px;
    padding: 0 8px 0 6px;
  }

  // The tabs beside the title go under it.
  .calm-top__row--tabs {
    flex-wrap: wrap;
    height: auto;
    padding-block: 6px 8px;

    .calm-top__tabs {
      order: 9;
      max-width: 100%;
      overflow-x: auto;
    }
  }

  .calm-top__crumbs {
    display: none;
  }

  .calm-top__burger.calm-top__burger {
    position: relative;
    display: inline-grid;
    width: 40px;
    height: 40px;
  }

  .calm-top .action-btn.action-btn {
    justify-content: center;
    width: 40px;
    height: 40px;
    padding: 0;
  }

  .calm-top .action-btn__text {
    display: none;
  }

  .calm-top__line {
    padding: 0 10px 8px;
  }
}
</style>
