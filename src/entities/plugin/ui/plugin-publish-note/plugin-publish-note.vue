<script lang="ts" setup>
import { CodeSnippet, EventNote } from '@/shared/ui'
import { publishPart } from '../../lib'

// The server sees that it runs in a container, not whether the port is published.
defineProps<{ port: number }>()
</script>

<template>
  <EventNote data-test="plugin-publish">
    <b>Buggregator runs in a container: publish port {{ port }} too</b>, or nothing outside reaches
    it. Start the container again with this part added:
    <CodeSnippet
      class="plugin-publish-note__code"
      language="bash"
      :code="publishPart(port)"
    />
  </EventNote>
</template>

<style lang="scss" scoped>
.plugin-publish-note__code {
  margin-top: 6px;
}
</style>
