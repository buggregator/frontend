<script lang="ts" setup>
import { isCommandPaletteOpen } from '@/shared/lib/command-palette'
import { lazyWindow } from '@/shared/lib/lazy-window'
import {
  holdToast,
  releaseToast,
  runToastAction,
  toastAction,
  toastMessage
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

  <CommandPalette v-if="isCommandPaletteOpen" @close="isCommandPaletteOpen = false" />

  <!-- Action toast. The live region stays in the DOM, so a screen reader
       hears each new message («Event deleted»). -->
  <Teleport to="body">
    <div role="status" aria-live="polite" class="action-toast-region">
      <transition name="toast">
        <div
          v-if="toastMessage"
          class="action-toast"
          :class="{ 'action-toast--acts': toastAction }"
          @pointerenter="holdToast('pointer')"
          @pointerleave="releaseToast('pointer')"
          @focusin="holdToast('focus')"
          @focusout="releaseToast('focus')"
        >
          {{ toastMessage }}
          <button
            v-if="toastAction"
            type="button"
            class="action-toast__act"
            data-test="toast-action"
            @click="runToastAction"
          >
            {{ toastAction.label }}
          </button>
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

.action-toast--acts {
  display: flex;
  align-items: center;
  gap: 12px;
  width: max-content;
  max-width: calc(100vw - 32px);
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
