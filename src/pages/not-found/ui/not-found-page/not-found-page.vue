<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import { RouteName } from '@/shared/types'
import { StatusPanel } from '@/shared/ui'

useTitle('Page not found | Buggregator')

const router = useRouter()
</script>

<template>
  <PageFrame title="Page not found">

    <StatusPanel
      title="Page not found"
      text="The address is wrong, or what it showed was deleted."
      action-label="Go to Home"
      @action="router.push({ name: RouteName.Home })"
    />
  </PageFrame>
</template>
