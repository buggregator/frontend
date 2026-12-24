<script lang="ts" setup>
import { EmailHtmlFrame, SectionCard } from '@/shared/ui'

defineProps<{ html: string; title: string }>()
</script>

<template>
  <!-- The sender's page as it is: its CSS and scripts run in the sandbox (opaque
       origin: no app page, login or storage); the frame takes the page's
       height, so only the app scrolls. -->
  <SectionCard flush>
    <EmailHtmlFrame
      class="html-page__frame"
      :html="html"
      :title="title"
      scripts
      fit
      min-height="calc(100dvh - 14.5rem)"
    />
  </SectionCard>
</template>

<style lang="scss" scoped>
.html-page__frame {
  // Pages are drawn for a white ground, as in mail previews.
  @apply block w-full border-0 bg-white;
}
</style>
