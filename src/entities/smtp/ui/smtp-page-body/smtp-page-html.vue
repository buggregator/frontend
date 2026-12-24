<script lang="ts" setup>
import { EmailHtmlFrame, EmailPreview, EmailPreviewDevice, SectionCard } from '@/shared/ui'

defineProps<{ html: string }>()
</script>

<template>
  <SectionCard flush>
    <EmailPreview :device="EmailPreviewDevice.Desktop">
      <EmailHtmlFrame
        class="w-full h-full"
        :html="html"
      />
    </EmailPreview>
  </SectionCard>
</template>
