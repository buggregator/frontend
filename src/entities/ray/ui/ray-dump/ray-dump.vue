<script lang="ts" setup>
import { ValueDump } from '@/shared/ui'
import { JsonTreeView } from '@/shared/ui/json-tree-view'

// Ray for PHP sends a value as the markup of its dumper, other clients send it
// as plain JSON: that would read «[object Object]».
defineProps<{ value: unknown }>()
</script>

<template>
  <JsonTreeView
    v-if="value !== null && typeof value === 'object'"
    :value="value"
  />
  <ValueDump
    v-else
    :value="String(value)"
  />
</template>
