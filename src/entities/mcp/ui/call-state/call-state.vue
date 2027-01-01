<script lang="ts" setup>
import { StateWord } from '@/shared/ui/state-word'
import { callState } from '../../lib/call-words'
import type { McpCall } from '../../types'

// How a call ended, or what it waits for.
defineProps<{ call: Pick<McpCall, 'state' | 'error' | 'progress'> }>()
</script>

<template>
  <StateWord :word="callState(call)" />
</template>
