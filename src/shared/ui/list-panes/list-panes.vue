<script lang="ts" setup>
import { nextTick, useTemplateRef, watch } from 'vue'
import { useRowKeys } from '../../lib/use-row-keys'
import { AppButton } from '../app-button'
import { PageSide } from '../page-side'

// A list and what is open from it: side by side, or one at a time. A row of the
// list carries its id in the attribute `row`.
type Props = {
  row: `data-${string}`
  // What the address says is open.
  pickedId: string
  // What stands on the right: also the one nobody picked.
  shownId: string
  isWide: boolean
  isLoading: boolean
  listLabel: string
  openLabel: string
  backLabel: string
  // The list scrolls in itself also beside the page: it draws only the rows in sight.
  ownScroll?: boolean
}
const props = defineProps<Props>()
// unseen: back at the list, whose row `id` is not drawn.
const emit = defineEmits<{ close: []; unseen: [id: string] }>()

const left = useTemplateRef<HTMLElement>('left')
const right = useTemplateRef<HTMLElement>('right')
useRowKeys(left, `[${props.row}]`)
const rowOf = (id: string) =>
  Array.from(left.value?.querySelectorAll<HTMLElement>(`[${props.row}]`) ?? []).find((el) => el.getAttribute(props.row) === id)

// A link to a row further down: it is in sight too.
watch(() => props.isLoading, (isLoading) => {
  if (!isLoading && props.pickedId) rowOf(props.pickedId)?.scrollIntoView?.({ block: 'nearest' })
}, { flush: 'post' })

// One pane at a time: the focus goes along, there and back.
watch(() => props.pickedId, async (id, before) => {
  if (props.isWide) return
  await nextTick()
  if (id) return right.value?.focus({ preventScroll: true })
  const row = rowOf(before)
  // The row is gone, or was never in the list: the list.
  ;(row ?? left.value)?.focus()
  if (!row) emit('unseen', before)
})
watch(() => props.shownId, () => right.value?.scrollTo?.({ top: 0 }))
</script>

<template>
  <div
    class="rules-page__panes"
    :data-show="pickedId ? 'right' : 'rules'"
  >
    <PageSide>
      <section
        ref="left"
        class="rules-page__left list-panes__left"
        :class="{ 'list-panes__left--own': ownScroll }"
        :aria-label="listLabel"
        tabindex="-1"
        :aria-busy="isLoading"
      >
        <slot name="list" />
      </section>
    </PageSide>

    <section
      ref="right"
      class="rules-page__right list-panes__right"
      :aria-label="openLabel"
      tabindex="-1"
    >
      <AppButton
        v-if="!isWide"
        variant="quiet"
        icon="arrow-left"
        class="list-panes__back"
        data-test="list-back"
        @click="emit('close')"
      >
        {{ backLabel }}
      </AppButton>
      <slot name="open" />
    </section>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.list-panes__left {
  &:focus {
    outline: none;
  }

  // The list ends with a line, and nothing more.
  :slotted(.rules-page__scroll) {
    border-bottom: 1px solid var(--edge);
  }
}

.list-panes__left.list-panes__left--own {
  flex-shrink: 1;
  height: 100%;
  min-height: 0;
}

.list-panes__right {
  gap: 12px;
  padding: 14px 16px 24px;
  overflow: auto;

  > * {
    flex: none;
  }

  &:focus {
    outline: none;
  }

  @media (max-width: 1023px) {
    padding: 4px 12px 20px;
  }
}

.list-panes__back {
  align-self: flex-start;
}
</style>
