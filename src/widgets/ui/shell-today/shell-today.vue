<script lang="ts" setup>
import { LayoutBase } from '../layout-base'
import { LayoutSidebar } from '../layout-sidebar'
import type { PageFrameProps } from '../page-frame'
import TodayHeader from './today-header.vue'
import { todayHead } from './today-heads'

// Today's look: the narrow menu, the header with crumbs, the page.
const props = defineProps<PageFrameProps>()

// The h1 is in the header there.
const headingOf = (name: unknown) =>
  todayHead(name).form === 'heading' ? '' : (props.heading ?? props.title)
</script>

<template>
  <LayoutBase :heading="headingOf($route.name)">
    <template #sidebar>
      <LayoutSidebar />
    </template>
    <template
      v-if="!headless"
      #header
    >
      <TodayHeader v-bind="props">
        <template
          v-if="$slots.title"
          #title
        >
          <slot name="title" />
        </template>
        <template
          v-if="$slots.tabs"
          #tabs
        >
          <slot name="tabs" />
        </template>
        <template
          v-if="$slots.controls"
          #controls
        >
          <slot name="controls" />
        </template>
      </TodayHeader>
    </template>
    <slot />
  </LayoutBase>
</template>
