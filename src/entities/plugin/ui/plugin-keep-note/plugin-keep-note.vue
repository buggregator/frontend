<script lang="ts" setup>
import { CodeSnippet, EventNote } from '@/shared/ui'
import type { PluginListing } from '../../types'

// A container without a volume loses the plugins with it: said before it does.
defineProps<{ listing: PluginListing | null }>()
</script>

<template>
  <EventNote
    v-if="listing?.kept === false"
    tone="warn"
    data-test="plugins-not-kept"
  >
    <b>Your plugins go away with this container.</b> To keep them, start it with a folder of yours:
    <CodeSnippet
      class="plugin-keep-note__code"
      language="bash"
      code="-v ./plugins:/plugins -e PLUGINS_DIR=/plugins"
    />
  </EventNote>
</template>

<style lang="scss" scoped>
.plugin-keep-note__code {
  margin-top: 6px;
}
</style>
