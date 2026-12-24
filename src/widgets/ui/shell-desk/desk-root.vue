<script lang="ts" setup>
import { computed } from 'vue'
import { RouterView, useRouter } from 'vue-router'
import DeskApp from './desk-app.vue'
import { placeOf } from './desk-layout'

// What stands around the pages of «Desk»: the menu and the list stay on screen
// while the pages change. Sign-in is a page without them; before the first
// page is known there is nothing.
const { currentRoute } = useRouter()
const isBare = computed(
  () => !currentRoute.value.matched.length || placeOf(currentRoute.value) === 'bare'
)
</script>

<template>
  <RouterView v-if="isBare" />
  <DeskApp v-else />
</template>
