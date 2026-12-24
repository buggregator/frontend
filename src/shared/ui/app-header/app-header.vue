<script lang="ts" setup>
import { PauseButton } from '../pause-button'
import { APP_HEADER_TOOLBAR_ID } from './toolbar'

// The page header (design #6737 A): row 1 «where I am» — crumbs, section
// tabs, actions; row 2 «how I look» (#toolbar) — the view, filters, period
// or the tabs of an event. A page that gives #toolbar always has row 2, even
// when it is empty, so the first filter does not move the page.
// While the app is paused every header says so first in its actions.
// `keepTitle`: the crumbs stay on phones too (they are hidden there by default).
defineProps<{ keepTitle?: boolean }>()
</script>

<template>
  <header
    class="app-header"
    :class="{ 'app-header--two-rows': $slots.toolbar }"
  >
    <div class="app-header__row">
      <nav
        class="app-header__nav"
        :class="{ 'app-header__nav--keep': keepTitle }"
        aria-label="Breadcrumb"
      >
        <slot />
      </nav>

      <!-- Section tabs next to the crumbs. -->
      <div
        v-if="$slots.tabs"
        class="app-header__tabs"
      >
        <!-- Keeps the crumbs and the tabs apart (#5999). -->
        <span
          class="app-header__tabs-sep"
          aria-hidden="true"
        />
        <slot name="tabs" />
      </div>

      <div
        class="app-header__actions"
        :class="{ 'app-header__actions--fill': !$slots.tabs && !keepTitle }"
      >
        <PauseButton />
        <slot name="controls" />
      </div>
    </div>

    <!-- Row 2. A page part below the header puts its own controls here with
         HeaderToolbarPortal (the tabs of an event, the views of a trace). -->
    <div
      v-if="$slots.toolbar"
      :id="APP_HEADER_TOOLBAR_ID"
      class="app-header__toolbar"
      data-test="app-header-toolbar"
    >
      <slot name="toolbar" />
    </div>
  </header>
</template>

<style lang="scss" scoped>
.app-header {
  @apply flex flex-col h-full min-w-0;
}

// The row heights come from the layout (--hdr-row, --hdr-bar); without it
// (a story) row 1 fills the header.
.app-header__row {
  @apply flex items-center justify-between gap-2 px-1 min-w-0;
  flex: 1 0 auto;
  height: var(--hdr-row, auto);
  // Room for a control the layout puts over row 1 (the phone's burger).
  padding-left: calc(0.25rem + var(--hdr-lead, 0px));
}

.app-header__nav {
  @apply hidden sm:flex items-center flex-none;
  @apply text-sm text-gray-600 dark:text-gray-400;
}

.app-header__nav--keep {
  @apply flex min-w-0 flex-initial;
}

.app-header__tabs {
  @apply flex items-center flex-1 min-w-0 mr-1 sm:mr-3;
}

.app-header__tabs-sep {
  @apply hidden sm:block flex-none h-4 w-px mr-4 bg-gray-200 dark:bg-gray-700;
}

.app-header__actions {
  // Shrinks (the search box first) when something sits next to the header,
  // such as the update pill on a phone.
  @apply flex items-center gap-1.5 min-w-0 ml-auto;
}

// Phones: the crumbs are hidden, so the controls (the search box first)
// take row 1's whole width instead of leaving a gap after the burger.
@media (max-width: 639px) {
  .app-header__actions--fill {
    @apply flex-1;
  }
}

// The line between the rows runs the header's full width: the toolbar
// reaches over the layout's side padding (--hdr-pad).
.app-header__toolbar {
  @apply flex items-center gap-2.5 min-w-0 flex-none;
  @apply border-t border-gray-200 dark:border-gray-700;
  @apply bg-gray-50 dark:bg-gray-900/40;
  height: var(--hdr-bar, 44px);
  margin-inline: calc(-1 * var(--hdr-pad, 0px));
  padding-inline: calc(var(--hdr-pad, 0px) + 0.25rem);
}

@media (max-width: 639px) {
  .app-header__toolbar {
    @apply gap-1.5;
  }

  // Buttons of a page that are not AppButton: a 44 px tap area.
  .app-header__actions :slotted(button:not(.app-button)) {
    @apply relative;
  }

  .app-header__actions :slotted(button:not(.app-button))::after {
    content: '';
    @apply absolute inset-x-0 -top-2 -bottom-2;
  }
}
</style>

<style lang="scss">
// One home for what every header draws (#6742): the crumbs and the words
// of its buttons. Global, but only inside the header.
.app-header {
  .nav__crumb {
    @apply text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap;
    @apply hover:text-gray-900 dark:hover:text-gray-100;
    @apply transition-colors;
  }

  .nav__sep {
    @apply text-gray-500 mx-1.5 text-sm;
  }

  .nav__current {
    @apply text-sm font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap;
  }

  // The word of a button (AppButton): on a phone the icon stands alone.
  .header-word {
    @apply hidden sm:inline;
  }
}

// AppButton in this header: filled, without an edge, 28 px on a phone too,
// for the rows are no higher.
.app-header__actions {
  --f-size: 12px;
  --btn-edge: 0px;
  --btn-gap: 6px;
  --btn-pad: 10px;
  --btn-bg: rgb(var(--gray-100));
  --btn-text: rgb(var(--gray-600));
  --btn-icon-text: rgb(var(--gray-600));
  --btn-hover: rgb(var(--gray-200));
  --btn-bad-bg: var(--btn-bg);
  --btn-bad-text: var(--btn-text);

  .app-button.app-button--icon {
    background: var(--btn-bg);

    &:hover:not(:disabled) {
      background: var(--btn-hover);
    }
  }

  @media (max-width: 639px) {
    .app-button.app-button {
      min-width: 0;
      height: 28px;

      &::before {
        inset: -8px -3px;
      }
    }

    .app-button.app-button--icon {
      width: 28px;

      &::before {
        inset: -8px -6px;
      }
    }
  }
}

.dark .app-header__actions {
  --btn-bg: rgb(var(--gray-700));
  --btn-text: rgb(var(--gray-300));
  --btn-icon-text: rgb(var(--gray-300));
  --btn-hover: rgb(var(--gray-600));
}
</style>
