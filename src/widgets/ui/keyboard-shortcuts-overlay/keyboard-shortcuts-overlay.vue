<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { SHORTCUT_GROUPS, capsOf, mountedStreams, shortcutsIn } from '@/shared/lib/shortcuts'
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
  .filter((group) => group.id !== 'stream' || mountedStreams.value > 0)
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
  color: var(--text-2);
  font-size: 13px;
}

.shortcuts-modal__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

// The switches stand at the left, buttons of a dialog at the right.
.shortcuts-modal__switches {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-right: auto;
}

.shortcuts-section__title {
  margin-bottom: 6px;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.shortcuts-section__list {
  border: 1px solid var(--edge);
  border-radius: 6px;
}

.shortcuts-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  min-height: 30px;
  padding: 4px 12px;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

.shortcuts-row--off {
  opacity: 0.4;
}

.shortcuts-row__keys {
  display: flex;
  align-items: center;
  gap: 4px;
}

.shortcuts-row__kbd {
  @apply font-mono;

  padding: 0 5px;
  border: 1px solid var(--line);
  border-radius: 4px;
  color: var(--text-2);
  font-size: 11px;
  font-weight: 500;
  line-height: 17px;
  white-space: nowrap;
}

.shortcuts-row__desc {
  color: var(--text);
  font-size: 13px;
}
</style>
