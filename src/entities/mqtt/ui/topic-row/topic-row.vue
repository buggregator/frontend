<script lang="ts" setup>
import { useTimeoutFn } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { countOf } from '@/shared/lib/formats/count-text'
import { IconSvg } from '@/shared/ui'
import { contentLine } from '../../lib/packet-words'
import type { TreeRow } from '../../lib/topic-tree'

// A level of the tree: a folder that opens, a topic with its last value, or both.
const props = defineProps<{ row: TreeRow; to?: RouteLocationRaw; selected?: boolean }>()
const emit = defineEmits<{ turn: [] }>()

const topic = computed(() => props.row.topic)
const inside = computed(() => `${countOf(props.row.topics, 'topic')}, ${props.row.messages.toLocaleString('en-US')}`)
const insideTitle = computed(() => `${countOf(props.row.topics, 'topic')}, ${countOf(props.row.messages, 'message')}`)
const value = computed(() => topic.value && contentLine({ ...topic.value.last, retain: topic.value.retained }))
// What the level is in: said, not shown.
const before = computed(() => {
  const { path } = props.row
  return path.slice(0, path.lastIndexOf('/') + 1)
})

// A value that has just come is marked for a moment.
const isFresh = ref(false)
const { start } = useTimeoutFn(() => (isFresh.value = false), 1200, { immediate: false })
watch(() => topic.value?.last.id, (_, was) => {
  if (was === undefined) return
  isFresh.value = true
  start()
})
</script>

<template>
  <div
    class="topic-row"
    :class="{ 'topic-row--on': selected }"
    :style="{ '--depth': row.depth }"
  >
    <button
      v-if="row.isFolder"
      type="button"
      class="topic-row__turn"
      :class="{ 'topic-row__turn--alone': !topic }"
      :aria-expanded="row.isOpen"
      :aria-label="topic ? `Topics in ${row.path}` : undefined"
      :title="insideTitle"
      :data-topic="topic ? undefined : `in ${row.path}`"
      :data-path="row.path"
      @click="emit('turn')"
    >
      <IconSvg
        :name="row.isOpen ? 'chevron-down' : 'chevron-right'"
        size="xs"
      />
      <template v-if="!topic">
        <span class="topic-row__name"><span class="sr-only">{{ before }}</span>{{ row.name }}</span>
        <span class="topic-row__inside">{{ inside }}</span>
      </template>
    </button>
    <RouterLink
      v-if="topic && to"
      :to="to"
      class="topic-row__topic"
      :aria-current="selected ? 'true' : undefined"
      :title="topic.name"
      :data-topic="topic.id"
      :data-path="row.path"
    >
      <span class="topic-row__name"><span class="sr-only">{{ before }}</span>{{ row.name }}</span>
      <span
        class="topic-row__value"
        :class="{ 'topic-row__value--fresh': isFresh && !selected }"
      >{{ value }}</span>
      <span
        v-if="topic.retained"
        class="topic-row__kept"
        title="Retained: the broker keeps the last message for who subscribes later"
      >
        <IconSvg
          name="pin"
          size="xs"
        />
        <span class="sr-only">retained</span>
      </span>
    </RouterLink>
  </div>
</template>

<style lang="scss" scoped>
.topic-row {
  --row-h: 29px;

  display: flex;
  padding-left: calc(8px + var(--depth) * 16px);

  &:hover {
    background: var(--field);
  }

  @media (max-width: 767px) {
    --row-h: 44px;
  }
}

.topic-row__turn,
.topic-row__topic {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  min-height: var(--row-h);
  text-align: left;

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.topic-row__turn {
  flex: none;
  justify-content: center;
  width: 20px;
  color: var(--text-3);

  @media (max-width: 767px) {
    width: 32px;
  }
}

.topic-row__turn--alone {
  flex: 1;
  justify-content: flex-start;
  width: auto;
  padding: 0 12px 0 4px;
}

.topic-row__topic {
  flex: 1;
  padding-right: 12px;

  // Under the names of the folders beside it.
  &:first-child {
    padding-left: 22px;
  }
}

.topic-row__name {
  @apply font-mono;

  flex: none;
  max-width: 70%;
  overflow: hidden;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-row__inside,
.topic-row__kept {
  flex: none;
  color: var(--text-3);
  font-size: 12.5px;
}

.topic-row__value {
  @apply font-mono;

  min-width: 0;
  padding: 1px 3px;
  overflow: hidden;
  border-radius: 3px;
  color: var(--text-2);
  font-size: 12.5px;
  font-variant-ligatures: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-row__value--fresh {
  background: var(--info-bg);
  color: var(--text);
}

.topic-row--on,
.topic-row--on:hover {
  background: var(--chosen);

  .topic-row__name {
    color: var(--on-chosen);
  }

  .topic-row__value,
  .topic-row__kept,
  .topic-row__turn {
    color: var(--text);
  }
}
</style>
