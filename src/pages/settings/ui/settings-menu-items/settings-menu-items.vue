<script lang="ts" setup>
import { useId } from 'vue'
import { SETTINGS_ITEMS } from '@/shared/constants/settings-catalog'
import { AppButton, CheckField } from '@/shared/ui'
import { useMenuItems } from '../../lib/use-menu-items'
import { SettingsRow } from '../settings-row'

// Settings › Menu: one box per left-menu entry, and «Show all» (#5949).
const { groups, hiddenCount, toggle, showAll } = useMenuItems()

const uid = useId()
const itemId = (id: string) => `${uid}-${id}`
const lockedNoteId = `${uid}-locked`
</script>

<template>
  <SettingsRow :item="SETTINGS_ITEMS.menuItems">
    <template #default>
      <AppButton
        data-test="menu-show-all"
        :disabled="hiddenCount === 0"
        @click="showAll"
      >
        Show all
      </AppButton>
    </template>

    <template #extra>
      <div class="s-menu">
        <div
          v-for="(group, gi) in groups"
          :key="group.title"
          role="group"
          :aria-labelledby="itemId(`group-${gi}`)"
          class="s-menu__group"
        >
          <p
            :id="itemId(`group-${gi}`)"
            class="s-menu__group-title"
          >
            {{ group.title }}
          </p>
          <div class="s-menu__items">
            <template
              v-for="item in group.items"
              :key="item.id"
            >
              <CheckField
                class="s-menu__item"
                :data-menu-item="item.id"
                :locked="item.locked"
                :model-value="item.shown"
                :label="item.label"
                :described-by="item.locked ? lockedNoteId : undefined"
                @update:model-value="toggle(item)"
              />
              <!-- Right after the locked one, so the eye links them. -->
              <p
                v-if="item.locked"
                :id="lockedNoteId"
                class="s-menu__note"
              >
                One item always stays on.
              </p>
            </template>
          </div>
        </div>
      </div>
    </template>
  </SettingsRow>
</template>

<style lang="scss" scoped>
.s-menu {
  margin-top: 6px;
}

.s-menu__group {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  gap: 8px;
  padding: 7px 0;

  @media (max-width: 639px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
}

.s-menu__group-title {
  color: var(--text-3);
  font-size: 12.5px;
  line-height: 20px;
}

.s-menu__items {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
}

.s-menu__item {
  @media (max-width: 639px) {
    min-height: 40px;
  }
}

.s-menu__note {
  color: var(--text-3);
  font-size: 12px;
  line-height: 20px;
}
</style>
