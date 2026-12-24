<script lang="ts" setup>
import { ValueDump } from '@/shared/ui'
import type { RayContentCustom } from '../../types'
import { RayBox } from '../ray-box'
import { RayHtml } from '../ray-html'

// ray()->html() sends a custom payload labelled «HTML».
defineProps<{ content: RayContentCustom }>()
</script>

<template>
  <RayHtml
    v-if="content.label === 'HTML'"
    :html="String(content.content ?? '')"
    title="Ray HTML"
    data-test="ray-html"
  />
  <RayBox v-else>
    <ValueDump :value="String(content.content)" />
  </RayBox>
</template>
