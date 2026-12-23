<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { useRouter } from 'vue-router'
import { LayoutBase, LayoutSidebar } from '@/widgets/ui'
import { RouteName } from '@/shared/types'
import { AppHeader, StatusPanel } from '@/shared/ui'

useTitle('Page not found | Buggregator')

const router = useRouter()
</script>

<template>
  <LayoutBase>
    <template #sidebar>
      <LayoutSidebar />
    </template>
    <template #header>
      <AppHeader>
        <span class="text-sm font-medium text-gray-800 dark:text-gray-200">Page not found</span>
      </AppHeader>
    </template>

    <StatusPanel
      title="Page not found"
      text="The address is wrong, or what it showed was deleted."
      action-label="Go to Home"
      @action="router.push({ name: RouteName.Home })"
    />
  </LayoutBase>
</template>
