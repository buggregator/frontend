<script lang="ts" setup>
import { nextTick, useTemplateRef, watch } from 'vue'
import { useRowKeys } from '@/shared/lib/use-row-keys'
import { AppButton, PageSide } from '@/shared/ui'

// A list and what is open from it: side by side, or one at a time. A row of the
// list carries its id in the attribute `row`.
type Props = {
  row: 'data-call' | 'data-run' | 'data-server' | 'data-tool'
  // What the address says is open.
  pickedId: string
  // What stands on the right: also the one nobody picked.
  shownId: string
  isWide: boolean
  isLoading: boolean
  listLabel: string
  openLabel: string
  backLabel: string
}
const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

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
  if (id) right.value?.focus({ preventScroll: true })
  // The row is gone, or was never in the list: the list.
  else (rowOf(before) ?? left.value)?.focus()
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
        class="rules-page__left mcp-panes__left"
        :aria-label="listLabel"
        tabindex="-1"
        :aria-busy="isLoading"
      >
        <slot name="list" />
      </section>
    </PageSide>

    <section
      ref="right"
      class="rules-page__right mcp-panes__right"
      :aria-label="openLabel"
      tabindex="-1"
    >
      <AppButton
        v-if="!isWide"
        variant="quiet"
        icon="arrow-left"
        class="mcp-panes__back"
        data-test="mcp-back"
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

.mcp-panes__left {
  &:focus {
    outline: none;
  }

  // The list ends with a line, and nothing more.
  :slotted(.rules-page__scroll) {
    border-bottom: 1px solid var(--edge);
  }
}

.mcp-panes__right {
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

.mcp-panes__back {
  align-self: flex-start;
}
</style>
