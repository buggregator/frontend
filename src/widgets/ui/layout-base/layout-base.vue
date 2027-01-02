<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { defineAsyncComponent, ref, watch } from 'vue'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { useConnectionStore } from '@/shared/stores/connections'
import { IconSvg } from '@/shared/ui'
import { useLiveState, useSidebarDrawer } from '../layout-sidebar'
import { ShellOverlays, useShellFeed } from '../shell-parts'

type Props = {
  // The page's h1. Pages with a visible h1 of their own leave it out.
  heading?: string
}

const props = withDefaults(defineProps<Props>(), { heading: '' })

const { isLostWS } = storeToRefs(useConnectionStore())
// A self-update restarts the server: the socket drop is expected then, and the
// restart strip explains it instead of the red banner.
const updateStore = useServerUpdateStore()
// Loaded only while an update runs: their styles stay out of the first load.
const loadUpdateProgress = () => import('../update-progress')
const UpdatePill = defineAsyncComponent(() => loadUpdateProgress().then((m) => m.UpdatePill))
const UpdateTopline = defineAsyncComponent(() => loadUpdateProgress().then((m) => m.UpdateTopline))
const UpdateRestartStrip = defineAsyncComponent(() =>
  loadUpdateProgress().then((m) => m.UpdateRestartStrip)
)
// The skip link moves focus by hand: following its href would leave
// #main-content in the URL (and in the history).
const mainRef = ref<HTMLElement | null>(null)
const skipToContent = () => mainRef.value?.focus()

// Phone: the rail is hidden, the burger opens the main menu as a drawer.
const drawer = useSidebarDrawer()
// Its dot: the live control is in the hidden menu.
const live = useLiveState()

const isDismissed = ref(false)
watch(isLostWS, () => (isDismissed.value = false))

useShellFeed()
</script>

<template>
  <div
    class="layout-base"
    :class="{
      'layout-base--no-sidebar': !$slots.sidebar,
      'layout-base--no-header': !$slots.header
    }"
  >
    <a
      href="#main-content"
      class="layout-base__skip"
      @click.prevent="skipToContent"
    >Skip to content</a>

    <div
      v-if="$slots.sidebar"
      class="layout-base__sidebar"
    >
      <slot name="sidebar" />
    </div>

    <div
      v-if="$slots.header"
      class="layout-base__header"
    >
      <button
        v-if="$slots.sidebar"
        type="button"
        class="layout-base__burger"
        data-test="sidebar-burger"
        title="Open menu"
        :aria-label="live.isLive ? 'Open menu' : `Open menu, ${live.label.toLowerCase()}`"
        :aria-expanded="drawer.isOpen.value"
        @click="drawer.open($event.currentTarget)"
      >
        <IconSvg
          class="layout-base__burger-icon"
          name="menu"
        />
        <span
          v-if="!live.isLive"
          class="layout-base__burger-dot"
          :class="{ 'layout-base__burger-dot--lost': live.state === 'lost' }"
          data-test="burger-dot"
        />
      </button>
      <div class="layout-base__header-slot">
        <slot name="header" />
      </div>
      <template v-if="updateStore.isActive">
        <UpdatePill class="layout-base__update-pill" />
        <UpdateTopline />
      </template>
    </div>

    <transition name="banner">
      <div
        v-if="isLostWS && !isDismissed && $slots.sidebar && updateStore.phase !== 'restarting'"
        class="layout-base__connection-banner"
      >
        <span>WebSocket disconnected. Events will not stream until connection is restored.</span>
        <button
          type="button"
          class="layout-base__connection-banner-close"
          aria-label="Dismiss"
          @click="isDismissed = true"
        >
          <IconSvg
            name="times"
            size="md"
          />
        </button>
      </div>
    </transition>

    <main
      id="main-content"
      ref="mainRef"
      class="layout-base__content"
      tabindex="-1"
    >
      <UpdateRestartStrip
        v-if="$slots.sidebar && updateStore.phase === 'restarting'"
        class="layout-base__update-strip"
      />
      <h1
        v-if="props.heading"
        class="sr-only"
      >
        {{ props.heading }}
      </h1>
      <slot />
    </main>

    <ShellOverlays />
  </div>
</template>

<style lang="scss" scoped>
@use 'src/assets/mixins' as mixins;

.layout-base {
  @apply flex min-h-screen items-stretch relative;
}

.layout-base__skip {
  @apply sr-only;

  &:focus {
    @apply not-sr-only fixed top-2 left-2 z-skip px-3 py-2 rounded-md;
    @apply bg-blue-600 text-white text-sm font-medium;
    @apply outline-none ring-2 ring-blue-300;
  }
}

.layout-base__content:focus {
  outline: none;
}

.layout-base__sidebar {
  @apply flex-none border-r border-gray-200 dark:border-gray-700 z-sidebar w-full h-full sticky top-0 h-screen max-h-screen;
  @include mixins.layout-sidebar;

  /* Phone: no rail (layout-sidebar hides it); only the drawer shows. */
  @media (max-width: 767px) {
    @apply border-r-0;
  }
}

/* The sidebar's menu is open over the page (below 1280 px): above the header
   and the connection banner. The whole selector sits in :global() — in a
   scoped style `:global(html.x) &` drops the `&`. */
:global(html.sidebar-overlay .layout-base__sidebar) {
  z-index: var(--z-overlay);
}

.layout-base__header {
  @include mixins.layout-head;
  @apply flex items-center;

  .layout-base--no-sidebar & {
    @apply left-0;
  }
}

/* Phone only (below md): the rail is hidden there. A 44 px target in row 1,
   out of the flow: row 2 (the toolbar) keeps the header's full width, and
   the icon lines up with row 2's first control. Row 1 makes room for it
   (--hdr-lead, read by AppHeader). */
.layout-base__burger {
  @apply hidden items-center justify-center w-11 h-11 rounded-md;
  @apply absolute z-10;
  left: calc(var(--hdr-pad, 0.5rem) + 0.25rem - 0.75rem);
  // A one-row header (36/40 px) is lower than the button: keep it on screen.
  top: max(0px, calc((var(--hdr-row, 2.25rem) - 2.75rem) / 2));
  @apply text-gray-600 dark:text-gray-300;
  @apply hover:bg-gray-100 dark:hover:bg-white/5;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;

  @media (max-width: 767px) {
    @apply flex;
  }
}

.layout-base__header:has(.layout-base__burger) {
  @media (max-width: 767px) {
    --hdr-lead: 2.5rem;
  }
}

.layout-base__burger-dot {
  @apply absolute w-2.5 h-2.5 rounded-full;
  top: 8px;
  right: 7px;
  background: var(--pause-line);
  box-shadow: 0 0 0 2px theme('colors.white');

  .dark & {
    box-shadow: 0 0 0 2px theme('colors.gray.800');
  }
}

.layout-base__burger-dot--lost {
  background: var(--f-err);
}

.layout-base__burger-icon {
  @apply w-5 h-5;
}

.layout-base__header-slot {
  @apply flex-1 min-w-0 h-full;
}

.layout-base__update-pill {
  @apply ml-2;
}

/* First in the page, kept in view under the header while it scrolls. A
   <section>: the page's own root is the <div> styled below. */
.layout-base__update-strip {
  @apply sticky top-0 z-sticky flex-none;
}

.layout-base__connection-banner {
  @apply fixed top-0 left-0 md:left-14 lg:left-16 xl:left-56 right-0 z-banner;
  @apply bg-red-600 text-white text-xs md:text-sm px-4 py-2;
  @apply flex items-center justify-between;
  transition: left 0.2s ease;
}

/* The whole selector in :global(): `:global(html.x) &` drops the `&`. */
:global(html.sidebar-collapsed .layout-base__connection-banner) {
  @media (min-width: 1280px) {
    left: 4rem;
  }
}

.layout-base__connection-banner-close {
  @apply text-white text-lg leading-none px-2 hover:opacity-70;
}

.banner-enter-active,
.banner-leave-active {
  transition:
    transform 0.3s ease,
    opacity 0.3s ease;
}

.banner-enter-from,
.banner-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

.layout-base__content {
  @include mixins.layout-body;
  @apply overflow-y-auto;

  & > div {
    @apply flex flex-col min-h-full flex-1;
  }

  .layout-base--no-sidebar & {
    @apply pl-0;
  }

  .layout-base--no-header & {
    @apply pt-0;
  }
}
</style>

<style lang="scss">
// The header's rows (design #6737 A): row 1 36/40/56 px; a header with a
// toolbar (AppHeader #toolbar) adds row 2, 44 px (52 on a phone, where row 1
// grows to 48 for 44 px targets). --hdr-pad is the header's side padding.
.layout-base {
  --hdr-row: 2.25rem;
  --hdr-bar: 0px;
  --hdr-pad: 0.5rem;

  @media (min-width: 640px) {
    --hdr-row: 2.5rem;
  }

  @media (min-width: 768px) {
    --hdr-row: 3.5rem;
    --hdr-pad: 1rem;
  }
}

.layout-base:has(.app-header--two-rows) {
  --hdr-row: 3rem;
  --hdr-bar: 44px;

  @media (max-width: 639px) {
    --hdr-bar: 52px;
  }
}
</style>
