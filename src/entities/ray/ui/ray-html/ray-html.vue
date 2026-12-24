<script lang="ts" setup>
import { EmailHtmlFrame } from '@/shared/ui'

// The sender's own markup as a page with its CSS. Its scripts do not run: Ray
// cards stand in the feed, where a script that sends events would start a new
// one with every card (as html event cards, #7091).
defineProps<{ html: string; title: string }>()
</script>

<template>
  <div class="ray-html">
    <EmailHtmlFrame
      class="ray-html__frame"
      :html="html"
      :title="title"
    />
  </div>
</template>

<style lang="scss" scoped>
.ray-html {
  // White as in mail previews; drag the corner for a taller page.
  height: 240px;
  min-height: 96px;
  overflow: hidden;
  resize: vertical;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: #fff;
}

.ray-html__frame {
  // Beats the 60vh min-height the mail preview sets on every iframe.
  @apply block w-full h-full min-h-0 border-0;
}
</style>
