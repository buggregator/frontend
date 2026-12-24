<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { AppButton, EventTile, IconSvg, SectionCard } from '@/shared/ui'
import type { RequestRow } from './request-rows'

// Events and other signals, one line each, a click leads there.
type Props = {
  title: string
  // Said above the rows: how sure the block is.
  hint?: string
  rows?: RequestRow[]
  error?: string
  // It is being asked again.
  busy?: boolean
}

const props = withDefaults(defineProps<Props>(), { hint: '', rows: () => [], error: '' })
const emit = defineEmits<{ retry: [] }>()

const FIRST = 5
const isOpen = ref(false)
const list = useTemplateRef<HTMLElement>('list')
// One row over is shown at once: the button would take its place.
const shown = computed(() =>
  isOpen.value || props.rows.length <= FIRST + 1 ? props.rows : props.rows.slice(0, FIRST)
)
const hidden = computed(() => props.rows.length - shown.value.length)

watch(
  () => props.rows,
  () => (isOpen.value = false)
)

const focusRow = (at: number) => list.value?.children[at]?.querySelector<HTMLElement>('a')?.focus()

// «Try again» goes away with the error: the focus moves to what came, or, when
// nothing did and the card goes too, to the page.
let retried = false
const retry = () => {
  retried = true
  emit('retry')
}
watch(
  () => props.error,
  async (error) => {
    if (error || !retried) return
    retried = false
    await nextTick()
    focusRow(0)
  }
)
onBeforeUnmount(() => {
  if (retried) document.getElementById('main-content')?.focus()
})

// The button goes away: the focus moves to the first row it opened.
const open = async () => {
  isOpen.value = true
  await nextTick()
  focusRow(FIRST)
}
</script>

<template>
  <SectionCard :title="title">
    <p
      v-if="error"
      class="related__hint"
      role="status"
    >
      Could not load what belongs to it. {{ error }}
    </p>
    <AppButton
      v-if="error"
      size="sm"
      :busy="busy"
      @click="retry"
    >
      Try again
    </AppButton>
    <p
      v-if="hint"
      class="related__hint"
    >
      {{ hint }}
    </p>
    <ul
      v-if="shown.length"
      ref="list"
      class="related__rows"
    >
      <li
        v-for="row in shown"
        :key="row.key"
      >
        <component
          :is="row.to ? RouterLink : 'div'"
          v-bind="row.to ? { to: row.to } : {}"
          class="related__row"
          data-test="related-row"
        >
          <EventTile
            :type="row.type"
            size="s"
          />
          <span class="sr-only">{{ row.name }}:</span>
          <span
            class="related__title"
            :title="row.title"
          >{{ row.title }}</span>
          <template v-if="row.failed">
            <IconSvg
              name="alert"
              size="xs"
              class="related__failed"
            /><span class="sr-only">failed</span>
          </template>
          <span
            v-if="row.note"
            class="related__note"
          >{{ row.note }}</span>
          <IconSvg
            v-if="row.to"
            name="chevron-right"
            size="sm"
            class="related__go"
          />
        </component>
      </li>
    </ul>
    <AppButton
      v-if="hidden"
      variant="quiet"
      size="sm"
      class="related__more"
      data-test="related-more"
      @click="open"
    >
      Show {{ hidden }} more
    </AppButton>
  </SectionCard>
</template>

<style lang="scss" scoped>
.related__hint {
  margin-bottom: 8px;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.45;
}

.related__rows {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1px;
  margin: 0 -6px;
}

.related__row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 3px 6px;
  border-radius: 5px;
  color: var(--text);
  font-size: 13px;
}

a.related__row:hover {
  background: var(--field);
}

a.related__row:hover .related__note {
  color: var(--text-2);
}

a.related__row:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: -2px;
}

.related__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related__note {
  flex: none;
  color: var(--text-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.related__failed {
  flex: none;
  color: var(--err);
}

.related__go {
  flex: none;
  color: var(--text-3);
}

.related__more {
  margin-top: 6px;
}
</style>
