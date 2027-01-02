<script lang="ts" setup>
import { flip, shift, useFloating } from '@floating-ui/vue'
import { onClickOutside } from '@vueuse/core'
import { nextTick, onMounted, ref, toRef } from 'vue'
import { useMenuKeys } from '@/shared/lib/use-menu-keys'
import { IconSvg } from '@/shared/ui'
import type { ShownWord } from './use-desk-words'

// Words of the menu as a list: under «More», under «+», all of them on a phone.
const props = defineProps<{
  words: ShownWord[]
  label: string
  anchor?: HTMLElement
  // Two columns over the whole width.
  sheet?: boolean
  title?: string
  note?: string
}>()
const emit = defineEmits<{ close: [] }>()

const root = ref<HTMLElement>()
const close = async (returnFocus = true) => {
  emit('close')
  if (!returnFocus) return
  await nextTick()
  props.anchor?.focus()
}
const { onKeydown, focusCurrent } = useMenuKeys(root, () => close())
onMounted(focusCurrent)
onClickOutside(root, () => close(false), { ignore: [toRef(props, 'anchor')] })
const { floatingStyles } = useFloating(toRef(props, 'anchor'), root, {
  placement: 'bottom-start',
  strategy: 'fixed',
  middleware: [flip(), shift({ padding: 8 })]
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="root"
      role="menu"
      :aria-label="label"
      class="menu-popup desk-word-list"
      :class="{ 'desk-word-list--sheet': sheet }"
      :style="sheet ? undefined : floatingStyles"
      @keydown="onKeydown"
    >
      <p
        v-if="title"
        class="desk-word-list__text"
      >
        {{ title }}
      </p>
      <RouterLink
        v-for="word in words"
        :key="word.id"
        :to="word.to"
        class="menu-popup__item"
        role="menuitem"
        tabindex="-1"
        :aria-current="word.isActive ? 'true' : undefined"
        :data-test="`desk-list-${word.id}`"
        @click="close(false)"
      >
        <IconSvg
          class="menu-popup__icon"
          :name="word.icon"
        />
        <span class="desk-word-list__word">{{ word.label }}</span>
        <span
          v-if="word.fresh"
          class="desk-word__new"
        >{{ word.fresh > 99 ? '99+' : word.fresh }}</span>
      </RouterLink>
      <p
        v-if="note"
        class="desk-word-list__text"
      >
        {{ note }}
      </p>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped src="../menu/menu-popup.scss"></style>
<style lang="scss">
.desk-word-list.desk-word-list {
  min-width: 200px;

  a[aria-current] {
    background: var(--desk-pick);
    color: var(--desk-pick-text);

    .menu-popup__icon,
    .desk-word__new {
      color: inherit;
    }
  }
}

.desk-word-list__word {
  flex: 1;
}

.desk-word-list__text {
  max-width: 280px;
  padding: 6px 8px;
  color: var(--text-2);
  font-size: 12px;
}

.desk-word-list--sheet.desk-word-list--sheet {
  position: fixed;
  inset: 52px 0 auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  max-width: none;
  max-height: calc(100dvh - 60px);
  border-width: 0 0 1px;
  border-radius: 0 0 14px 14px;

  .desk-word-list__text {
    grid-column: 1 / -1;
  }
}
</style>
