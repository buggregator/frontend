<script lang="ts" setup>
import { computed, nextTick, toRef, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { foldersOf, TopicRow, type MqttTopic } from '@/entities/mqtt'
import { useVirtualFeed } from '@/shared/lib/use-virtual-feed'
import { useTopicFolders } from '../../lib'

// The topics by folders. Only the rows in sight are drawn: there may be 10,000.
type Props = {
  topics: MqttTopic[]
  // What they were found by.
  q: string
  project: string | undefined
  shownId: string
  linkTo: (id: string) => RouteLocationRaw
}
const props = defineProps<Props>()

const { rows, turn, reveal } = useTopicFolders(toRef(props, 'topics'), toRef(props, 'q'), toRef(props, 'project'))
const keyOf = (path: string) => `mqtt-topic:${path}`
const keys = computed(() => rows.value.map(({ path }) => keyOf(path)))
const { scroller, range, padTop, padBottom, scrollToKey } = useVirtualFeed(keys, { estimate: 29, overscan: 400, firstPage: 60 })
const drawn = computed(() => rows.value.slice(range.value.start, range.value.end))

// The open topic has its row, and in sight. Folders the person closes later stay closed.
const shownName = computed(() => props.topics.find(({ id }) => String(id) === props.shownId)?.name)
watch(shownName, async (name) => {
  if (name === undefined) return
  reveal(name)
  await nextTick()
  scrollToKey(keyOf(name), 'instant')
}, { immediate: true, flush: 'post' })

const frame = () => new Promise((done) => requestAnimationFrame(done))
/** For a list that was hidden until now: its rows are drawn and measured first, or the row would be drawn anew and lose the focus. */
const focusTopic = async (id: string) => {
  const name = props.topics.find((topic) => String(topic.id) === id)?.name
  if (name === undefined) return
  reveal(name)
  await frame()
  await frame()
  // The person may have gone on meanwhile.
  if (scroller.value?.offsetParent) await focusRow(name)
}
defineExpose({ focusTopic })

// ---- the keys of a tree: right opens, left closes or goes to the folder ------------
const focusRow = async (path: string) => {
  await scrollToKey(keyOf(path), 'instant')
  document.getElementById(keyOf(path))?.querySelector<HTMLElement>('[data-topic]')?.focus()
}
const onSide = (e: KeyboardEvent, to: boolean) => {
  const path = (e.target as HTMLElement).closest<HTMLElement>('[data-path]')?.dataset.path
  const row = rows.value.find((r) => r.path === path)
  if (!row || e.altKey || e.ctrlKey || e.metaKey) return
  const folder = foldersOf(row.path).at(-1)
  if (row.isFolder && row.isOpen !== to) turn(row.path, to)
  else if (!to && folder !== undefined) focusRow(folder)
  else return
  e.preventDefault()
}
</script>

<template>
  <div
    ref="scroller"
    class="topic-tree"
  >
    <ul
      aria-label="Topics"
      :style="{ paddingTop: `${padTop}px`, paddingBottom: `${padBottom}px` }"
      @keydown.right="onSide($event, true)"
      @keydown.left="onSide($event, false)"
    >
      <li
        v-for="row in drawn"
        :id="keyOf(row.path)"
        :key="row.path"
        data-virtual-item
      >
        <TopicRow
          :row="row"
          :to="row.topic ? linkTo(String(row.topic.id)) : undefined"
          :selected="!!row.topic && String(row.topic.id) === shownId"
          @turn="turn(row.path)"
        />
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.topic-tree {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border-top: 1px solid var(--edge);
  // useVirtualFeed keeps the place itself.
  overflow-anchor: none;
}
</style>
