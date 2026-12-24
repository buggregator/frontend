<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { PageFrame } from '@/widgets/ui'
import { SettingsPageContent } from '../settings-page-content'

useTitle('Settings | Buggregator')
</script>

<template>
  <PageFrame
    class="settings-page"
    title="Settings"
    toolbar
  >
    <SettingsPageContent />
  </PageFrame>
</template>

<style lang="scss" scoped>
.settings-page {
  display: block;
}
</style>
