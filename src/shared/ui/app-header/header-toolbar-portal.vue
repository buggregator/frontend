<script lang="ts" setup>
import { useHeaderToolbar, useHeaderToolbarId } from './toolbar'

// Its content goes to row 2 of the page header when the page has one
// (provideHeaderToolbar); otherwise (a story, a test, a page without row 2)
// it stays in place.
const active = useHeaderToolbar()
const id = useHeaderToolbarId()
</script>

<template>
  <Teleport
    defer
    :to="`#${id}`"
    :disabled="!active"
  >
    <slot />
  </Teleport>
</template>
