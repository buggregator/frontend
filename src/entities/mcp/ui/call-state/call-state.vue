<script lang="ts" setup>
import { callState } from '../../lib/call-words'
import type { McpCall } from '../../types'
import StateWord from './state-word.vue'

// How a call ended, or what it waits for.
defineProps<{ call: Pick<McpCall, 'state' | 'error' | 'progress'> }>()
</script>

<template>
  <StateWord :word="callState(call)" />
</template>
