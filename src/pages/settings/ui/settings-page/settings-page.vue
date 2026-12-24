<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import { useServerUpdateStore } from '@/entities/server-update'
import { SettingsPageContent } from '../settings-page-content'

useTitle('Settings | Buggregator')

// A link to a section (/settings#keyboard; the Settings dot and the header
// pill link to #updates). The page scrolls inside <main>, so the section is
// brought into view by hand: on the link, and again once About & updates has
// its content (it waits for GET /api/update).
const route = useRoute()
const { status: updateStatus } = storeToRefs(useServerUpdateStore())

watch(
  [() => route.hash, () => !!updateStatus.value],
  async ([hash]) => {
    const id = hash.slice(1)
    if (!id) return
    await nextTick()
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  },
  { immediate: true }
)
</script>

<template>
  <PageFrame class="settings-page" title="Settings">

    <SettingsPageContent />
  </PageFrame>
</template>

<style lang="scss" scoped>
.settings-page {
  display: block;
}
</style>
