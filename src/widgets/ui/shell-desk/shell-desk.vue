<script lang="ts" setup>
import { usePane } from '@/shared/lib/shell'
import type { PageFrameProps } from '../page-frame'
import DeskListFrame from './desk-list-frame.vue'
import DeskPageFrame from './desk-page-frame.vue'

// «Desk» (design #12460): the frame of one page. What stands around the pages
// is desk-root.vue. The class of the page lands on the outer box: whatever
// display it sets, the frame inside keeps its own.
const props = defineProps<PageFrameProps>()
const pane = usePane()
</script>

<template>
  <div class="desk-page">
    <component
      :is="pane?.name === 'list' ? DeskListFrame : DeskPageFrame"
      v-bind="props"
    >
      <template
        v-if="$slots.title && !headless"
        #title
      >
        <slot name="title" />
      </template>
      <template
        v-if="$slots.controls && !headless"
        #controls
      >
        <slot name="controls" />
      </template>
      <slot />
    </component>
  </div>
</template>

<style lang="scss" src="./desk.scss"></style>
<style lang="scss">
.desk-page {
  flex: 1;
  min-width: 0;
  height: 100%;
}
</style>
