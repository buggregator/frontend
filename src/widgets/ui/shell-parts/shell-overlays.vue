<script lang="ts" setup>
import { defineAsyncComponent } from 'vue'
import { isCommandPaletteOpen } from '@/shared/lib/command-palette'
import { useGlobalShortcuts } from '@/shared/lib/use-global-shortcuts'
import { toastMessage } from '@/shared/lib/use-keyboard-nav'

// What opens over the page in every look: the list of shortcuts, «Go to…»,
// short notices. The keys that work everywhere come with it.
const { isShortcutsOverlayOpen } = useGlobalShortcuts()
// Ctrl/⌘+K: loaded on first open, its styles stay out of the first load.
const CommandPalette = defineAsyncComponent(() =>
  import('../command-palette').then((m) => m.CommandPalette)
)
// The same for the list of shortcuts (?).
const KeyboardShortcutsOverlay = defineAsyncComponent(() =>
  import('../keyboard-shortcuts-overlay').then((m) => m.KeyboardShortcutsOverlay)
)
</script>

<template>
  <KeyboardShortcutsOverlay
    v-if="isShortcutsOverlayOpen"
    @close="isShortcutsOverlayOpen = false"
  />

  <CommandPalette v-if="isCommandPaletteOpen" @close="isCommandPaletteOpen = false" />

  <!-- Action toast. The live region stays in the DOM, so a screen reader
       hears each new message («Event deleted»). -->
  <Teleport to="body">
    <div role="status" aria-live="polite" class="action-toast-region">
      <transition name="toast">
        <div v-if="toastMessage" class="action-toast">
          {{ toastMessage }}
        </div>
      </transition>
    </div>
  </Teleport>
</template>

<style lang="scss">
.action-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--z-toast);
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  background: theme('colors.gray.800');
  color: theme('colors.gray.100');
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  pointer-events: none;

  .dark & {
    background: theme('colors.gray.200');
    color: theme('colors.gray.800');
  }
}

.toast-enter-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(8px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-4px);
}
</style>
