<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { PageFrame } from '@/widgets/ui'
import { RouteName } from '@/shared/types'
import { StatusPanel } from '@/shared/ui'

useTitle('Page not found | Buggregator')
</script>

<template>
  <PageFrame title="Not found">
    <StatusPanel
      title="No such page"
      text="The address is wrong, or the page has moved."
      action-label="All events"
      action-icon="events"
      :action-to="{ name: RouteName.Home }"
    />
  </PageFrame>
</template>
