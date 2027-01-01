<script lang="ts" setup>
import { isCommandPaletteOpen } from '@/shared/lib/command-palette'
import { lazyWindow } from '@/shared/lib/lazy-window'
import {
  holdToast,
  releaseToast,
  runOffer,
  toastMessage,
  toastOffers,
  waitLines
} from '@/shared/lib/toast'
import { useGlobalShortcuts } from '@/shared/lib/use-global-shortcuts'

// What opens over the page in every look: the list of shortcuts, «Go to…»,
// short notices. The keys that work everywhere come with it.
const { isShortcutsOverlayOpen } = useGlobalShortcuts()
// Ctrl/⌘+K: loaded on first open, its styles stay out of the first load. What
// is typed meanwhile goes to its field, not to the list behind.
const CommandPalette = lazyWindow(() =>
  import('../command-palette').then((m) => m.CommandPalette)
)
// The same for the list of shortcuts (?).
const KeyboardShortcutsOverlay = lazyWindow(() =>
  import('../keyboard-shortcuts-overlay').then((m) => m.KeyboardShortcutsOverlay)
)
</script>

<template>
  <KeyboardShortcutsOverlay
    v-if="isShortcutsOverlayOpen"
    @close="isShortcutsOverlayOpen = false"
  />

  <CommandPalette
    v-if="isCommandPaletteOpen"
    @close="isCommandPaletteOpen = false"
  />

  <!-- The live region stays in the DOM, so a screen reader hears each new
       message («Event deleted»). -->
  <Teleport to="body">
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      class="toasts"
      @pointerover="holdToast('pointer')"
      @pointerleave="releaseToast('pointer')"
      @focusin="holdToast('focus')"
      @focusout="releaseToast('focus')"
    >
      <div
        v-for="offer in toastOffers"
        :key="offer.id"
        class="action-toast action-toast--acts"
      >
        {{ offer.message }}
        <button
          type="button"
          class="action-toast__act"
          data-test="toast-action"
          @click="runOffer(offer)"
        >
          {{ offer.label }}
        </button>
      </div>
      <div
        v-for="line in waitLines"
        :key="line"
        class="action-toast"
        data-test="toast-wait"
      >
        {{ line }}
      </div>
      <div
        v-if="toastMessage"
        class="action-toast"
      >
        {{ toastMessage }}
      </div>
    </div>
  </Teleport>
</template>

<style lang="scss">
.toasts {
  position: fixed;
  inset-inline: 16px;
  bottom: 24px;
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.action-toast {
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  background: theme('colors.gray.800');
  color: theme('colors.gray.100');
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  animation: toast-in 0.15s ease;

  .dark & {
    background: theme('colors.gray.200');
    color: theme('colors.gray.800');
  }
}

.action-toast--acts {
  display: flex;
  align-items: center;
  gap: 12px;
  pointer-events: auto;
}

.action-toast__act {
  flex: none;
  min-height: 28px;
  margin-block: -4px;
  padding-inline: 6px;
  border-radius: 4px;
  color: theme('colors.blue.300');
  font-weight: 600;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid currentcolor;
  }

  .dark & {
    color: theme('colors.blue.700');
  }

  @media (max-width: 700px) {
    min-height: 44px;
  }
}

@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
</style>
