<script lang="ts" setup>
import { SkeletonLoader } from '../skeleton-loader'
import { StatusPanel } from '../status-panel'

// The right side while there is nothing of the picked thing to show.
type Props = {
  // «call», «server», «run»
  what: string
  state: 'none' | 'loading' | 'ready' | 'error'
  isDeleted: boolean
  error: string
}
defineProps<Props>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <SkeletonLoader
    v-if="state === 'loading'"
    variant="card"
    :rows="4"
    :aria-label="`Loading the ${what}`"
  />
  <StatusPanel
    v-else-if="state === 'error'"
    compact
    :tone="isDeleted ? 'empty' : 'error'"
    :title="isDeleted ? `No such ${what}` : `Could not load the ${what}`"
    :text="isDeleted ? 'It was deleted, or made room for newer ones.' : error"
    :action-label="isDeleted ? '' : 'Try again'"
    @action="emit('retry')"
  />
  <StatusPanel
    v-else
    compact
    :title="`No ${what} is open`"
    text="Pick one in the list."
  />
</template>
