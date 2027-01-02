<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, ref } from 'vue'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { useLookStore } from '@/shared/stores'
import { useConnectionStore } from '@/shared/stores/connections'
import { useSidebarDrawer } from '../layout-sidebar'
import type { PageFrameProps } from '../page-frame'
import { ShellOverlays, useShellFeed } from '../shell-parts'
import CalmHeader from './calm-header.vue'
import CalmMenu from './calm-menu.vue'

// «Calm» (design #12459): the menu on the left, the title and one line under
// it, the page. Only the page scrolls, so the header is always in sight.
// The class of the page lands on the outer box: whatever display it sets, the
// menu and the page stay side by side.
const props = defineProps<PageFrameProps>()

useShellFeed()

const { isLostWS } = storeToRefs(useConnectionStore())
const update = useServerUpdateStore()
const UpdateRestartStrip = defineAsyncComponent(() =>
  import('../update-progress').then((m) => m.UpdateRestartStrip)
)

// Shown once: either answer is a choice, and it is kept.
const lookStore = useLookStore()
const LookNote = defineAsyncComponent(() => import('./look-note.vue'))

const main = ref<HTMLElement | null>(null)
const skip = () => main.value?.focus()

// Phone: nothing behind the open menu takes the focus or a tap.
const isPhone = useMediaQuery('(max-width: 700px)')
const drawer = useSidebarDrawer()
const isBehind = computed(() => isPhone.value && drawer.isOpen.value)
</script>

<template>
  <div class="calm-page">
    <div class="calm">
      <a
        href="#main-content"
        class="calm__skip"
        @click.prevent="skip"
      >Skip to content</a>
      <CalmMenu />
      <div
        class="calm__column"
        :inert="isBehind"
      >
        <UpdateRestartStrip v-if="update.phase === 'restarting'" />
        <CalmHeader v-bind="props">
          <template
            v-if="$slots.title && !headless"
            #title
          >
            <slot name="title" />
          </template>
          <template
            v-if="$slots.controls && !headless"
            #controls
          >
            <slot name="controls" />
          </template>
        </CalmHeader>
        <p
          v-if="isLostWS && update.phase !== 'restarting'"
          class="calm__lost"
          role="alert"
        >
          No connection to the server. New events will show when it is back; it is tried again by itself.
        </p>
        <LookNote
          v-if="lookStore.isNoteDue"
          @keep="lookStore.setLook(lookStore.look)"
          @back="lookStore.setLook('today')"
        />
        <main
          id="main-content"
          ref="main"
          class="calm__main"
          tabindex="-1"
        >
          <slot />
        </main>
      </div>
      <ShellOverlays />
    </div>
  </div>
</template>

<style lang="scss">
.calm {
  // Pages measure the height above them by these (as in layout-base).
  --hdr-row: 48px;
  --hdr-bar: 0px;
  // The line of filters is on the page's ground, as the header above it.
  --bar-bg: var(--page);

  display: flex;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: var(--page);
  color: var(--text);

  @media (max-width: 700px) {
    --hdr-row: 52px;
  }
}

// Phone: the header has a «Rules» button instead of these tabs.
.calm-page .events-list-page__phone-tabs {
  display: none;
}

// The header has said it already.
.calm-page.settings-page .event-detail__header {
  display: none;
}

.calm__column {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.calm__main {
  // Holds what is placed absolutely in it (sr-only words): outside of it they
  // would make the document as tall as the page, and the app would scroll away.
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

  .filter-bar {
    background: var(--bar-bg);
    border-color: var(--edge);
  }

  // Phone: the search, the filters and the period are one line that scrolls
  // sideways (the bar itself folds them in two, for today's look).
  @media (max-width: 639px) {
    .filter-bar.filter-bar {
      flex-wrap: nowrap;
      padding: 0 10px 10px;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .filter-bar .filter-bar__search {
      flex: 1 0 150px;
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
}

.calm__skip {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: var(--z-skip);
  padding: 8px 12px;
  border-radius: 6px;
  background: #2563eb;
  color: #fff;
  font-size: 14px;
  font-weight: 500;

  &:not(:focus) {
    clip-path: inset(50%);
    pointer-events: none;
  }
}

.calm__lost {
  flex: none;
  padding: 9px 16px;
  background: var(--err-bg);
  color: var(--err);
  font-size: 13px;
}
</style>
