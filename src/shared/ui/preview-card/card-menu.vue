<script lang="ts" setup>
import { onClickOutside } from '@vueuse/core'
import { nextTick, onMounted, ref, toRef } from 'vue'
import { useMenuKeys } from '../../lib/use-menu-keys'
import { usePopoverPlace } from '../../lib/use-popover-place'
import { IconSvg } from '../icon-svg'
import type { CardMenuItem } from './types'

// The list a button of a card opens; a sheet at the bottom on a phone. The
// button (`anchor`) gets the focus back.
const props = defineProps<{ anchor: HTMLElement; items: CardMenuItem[]; label: string }>()
const emit = defineEmits<{ pick: [id: string]; close: [] }>()

const root = ref<HTMLElement | null>(null)
const style = usePopoverPlace(toRef(props, 'anchor'), root, { placement: 'bottom-end', floating: true })

const close = async (returnFocus = true) => {
  emit('close')
  if (!returnFocus) return
  await nextTick()
  props.anchor.focus()
}
// Tab goes on from the button, not from the end of the page where the list is.
const leave = () => {
  props.anchor.focus()
  close(false)
}
const pick = (item: CardMenuItem) => {
  if (item.disabled) return
  emit('pick', item.id)
  close()
}

const { onKeydown, focusCurrent } = useMenuKeys(root, () => close())
onMounted(focusCurrent)
onClickOutside(root, () => close(false), { ignore: [toRef(props, 'anchor')] })
</script>

<template>
  <Teleport to="body">
    <div
      ref="root"
      role="menu"
      class="card-menu"
      :aria-label="label"
      :style="style"
      @keydown="onKeydown"
      @keydown.tab="leave"
    >
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        role="menuitem"
        tabindex="-1"
        class="card-menu__item"
        :class="{ 'card-menu__item--danger': item.danger }"
        :aria-disabled="item.disabled || undefined"
        @click="pick(item)"
      >
        <IconSvg
          :name="item.icon"
          size="md"
        />
        {{ item.label }}
      </button>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.card-menu {
  z-index: var(--z-popover);
  display: grid;
  gap: 1px;
  min-width: 190px;
  max-height: var(--popover-room, 60vh);
  padding: 4px;
  overflow-y: auto;
  border: 1px solid var(--pop-line);
  border-radius: var(--pop-r);
  background: var(--pop);
  box-shadow: 0 16px 36px -10px rgb(0 0 0 / 45%);
  color: var(--text);
  font-size: 13px;

  @media (max-width: 639px) {
    position: fixed;
    inset: auto 0 0;
    padding: 8px 8px 14px;
    border-width: 1px 0 0;
    border-radius: 14px 14px 0 0;
    box-shadow: 0 0 0 100vmax rgb(6 8 13 / 60%);
  }
}

.card-menu__item {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: var(--pop-row);
  padding: 4px 8px;
  border-radius: 6px;
  text-align: left;

  &:hover,
  &:focus-visible {
    background: var(--pop-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  &[aria-disabled='true'] {
    opacity: 0.5;
    cursor: not-allowed;
  }

  @media (max-width: 639px) {
    min-height: 44px;
    font-size: 14px;
  }
}

.card-menu__item--danger {
  color: var(--err);
}
</style>
