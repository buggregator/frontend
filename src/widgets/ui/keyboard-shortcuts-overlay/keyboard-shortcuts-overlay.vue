<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { SHORTCUT_GROUPS, capsOf, shortcutsIn } from '@/shared/lib/shortcuts'
import { useSettingsStore } from '@/shared/stores'
import { AppDialog, SwitchField } from '@/shared/ui'

const emit = defineEmits<{
  close: []
}>()

// Open as long as it is mounted: «?» takes it away without a click on «Close».
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
onMounted(() => dialog.value?.open(undefined, 'button'))
onBeforeUnmount(() => dialog.value?.close())

const settingsStore = useSettingsStore()
const { isSingleKeyShortcutsEnabled, isKeyHintsEnabled } = storeToRefs(settingsStore)

// Read from the one registry the key handlers use.
const sections = SHORTCUT_GROUPS
  .map((group) => ({ title: group.title, shortcuts: shortcutsIn(group.id) }))
  .filter((section) => section.shortcuts.length > 0)
</script>

<template>
  <Teleport to="body">
    <AppDialog
      ref="dialog"
      title="Keyboard shortcuts"
      width="lg"
      light
      @closed="emit('close')"
    >
      <p class="shortcuts-modal__note">
        Most shortcuts work when the cursor is not in a text field.
        <template v-if="!isSingleKeyShortcutsEnabled">
          Single-key shortcuts are off: the dimmed ones do nothing.
        </template>
      </p>

      <div class="shortcuts-modal__body">
        <div
          v-for="section in sections"
          :key="section.title"
          class="shortcuts-section"
        >
          <h3 class="shortcuts-section__title">
            {{ section.title }}
          </h3>
          <div class="shortcuts-section__list">
            <div
              v-for="shortcut in section.shortcuts"
              :key="shortcut.id"
              class="shortcuts-row"
              :class="{ 'shortcuts-row--off': shortcut.singleKey && !isSingleKeyShortcutsEnabled }"
            >
              <span class="shortcuts-row__keys">
                <kbd
                  v-for="key in capsOf(shortcut)"
                  :key="key"
                  class="shortcuts-row__kbd"
                >{{
                  key
                }}</kbd>
              </span>
              <span class="shortcuts-row__desc">{{ shortcut.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="shortcuts-modal__switches">
          <SwitchField
            label="Single-key shortcuts"
            :model-value="isSingleKeyShortcutsEnabled"
            @update:model-value="settingsStore.changeSingleKeyShortcuts()"
          />
          <SwitchField
            label="Show key hints"
            :model-value="isKeyHintsEnabled"
            @update:model-value="settingsStore.changeKeyHints()"
          />
        </div>
      </template>
    </AppDialog>
  </Teleport>
</template>

<style lang="scss" scoped>
.shortcuts-modal__note {
  @apply text-xs text-gray-500 dark:text-gray-400;
}

.shortcuts-modal__body {
  @apply grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5;
}

// The switches stand at the left, buttons of a dialog at the right.
.shortcuts-modal__switches {
  @apply flex flex-wrap gap-x-6 gap-y-2 mr-auto;
}

.shortcuts-section__title {
  @apply text-2xs font-semibold uppercase tracking-wider;
  @apply text-gray-500 dark:text-gray-400;
  @apply mb-2;
}

.shortcuts-section__list {
  @apply flex flex-col gap-1;
}

.shortcuts-row {
  @apply grid items-center gap-3;
  @apply py-0.5;
  grid-template-columns: 4.5rem 1fr;
}

.shortcuts-row--off {
  @apply opacity-40;
}

.shortcuts-row__keys {
  @apply flex items-center gap-1;
}

.shortcuts-row__kbd {
  @apply inline-flex items-center justify-center;
  @apply min-w-[24px] h-6 px-1.5;
  @apply rounded-md;
  @apply text-xs font-mono font-medium;
  @apply bg-gray-100 dark:bg-gray-700;
  @apply text-gray-600 dark:text-gray-300;
  @apply border border-gray-200 dark:border-gray-600;
  box-shadow: 0 1px 0 theme('colors.gray.300');

  .dark & {
    box-shadow: 0 1px 0 theme('colors.gray.600');
  }
}

.shortcuts-row__desc {
  @apply text-xs text-gray-600 dark:text-gray-300;
}
</style>
