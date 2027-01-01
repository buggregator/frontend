<script lang="ts" setup>
import { useShell } from '@/shared/lib/shell'
import { provideHeaderToolbar } from '@/shared/ui/app-header'
import PlainFrame from './plain-frame.vue'
import type { PageFrameProps } from './types'

// Every page sits in one: it names its title, tabs, actions and content, and
// the shell of the look in use places them.
const props = withDefaults(defineProps<PageFrameProps>(), {
  heading: undefined,
  crumbs: () => [],
  titleHint: undefined,
  count: null
})

const shell = useShell()

// The page's parts may fill the second row only while there is one.
provideHeaderToolbar(() => props.toolbar)
</script>

<template>
  <component
    :is="shell?.component ?? PlainFrame"
    v-bind="props"
  >
    <template
      v-for="(_, name) in $slots"
      :key="name"
      #[name]
    >
      <slot :name="name" />
    </template>
  </component>
</template>
