<script lang="ts" setup>
import { PLUGINS_PATH } from '@/shared/lib/plugin-words'
import { EventTypes } from '@/shared/types'
import { EventTile, StatusPanel } from '@/shared/ui'

// No card of a plugin yet: the way to make one. Its own chunk.
</script>

<template>
  <StatusPanel
    title="No plugin cards yet"
    text="A plugin turns JSON of any service into a readable card. Pick a caught request to start from."
    action-label="Open plugins"
    :action-to="PLUGINS_PATH"
    data-test="no-plugin-cards"
  >
    <template #mark>
      <EventTile
        :type="EventTypes.Plugin"
        size="l"
      />
    </template>
  </StatusPanel>
</template>
