<script lang="ts" setup>
import { AppHeader, HeaderCount } from '@/shared/ui'
import type { PageFrameProps } from './types'

// The page without a shell: a story, a test, or a shell that failed to load.
defineProps<PageFrameProps>()
</script>

<template>
  <div class="plain-frame">
    <AppHeader
      v-if="!headless"
      keep-title
    >
      <h1 class="nav__current">
        {{ heading || title }}
      </h1>
      <slot name="title" />
      <HeaderCount
        v-if="count"
        :shown="count.shown"
        :total="count.total"
      />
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
      <template
        v-if="toolbar"
        #toolbar
      />
    </AppHeader>
    <main
      id="main-content"
      tabindex="-1"
    >
      <slot />
    </main>
  </div>
</template>
