<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { servicesChain } from '../../lib/otel'

// The services a trace went through: shop-web, an arrow, checkout-api.
// Inline, so the parent's `truncate` cuts it like text; the whole chain is in
// the tooltip, where only text can be.
const props = defineProps<{ services?: string[] }>()

const parts = computed(() => servicesChain(props.services))
</script>

<template>
  <span :title="services?.join(', ')">
    <template
      v-for="(part, i) in parts"
      :key="i"
    >
      <template v-if="i > 0">
        {{ ' ' }}<IconSvg
          name="arrow-right"
          size="xs"
        /><span class="sr-only">to</span>{{ ' ' }}
      </template>{{ part }}
    </template>
  </span>
</template>
