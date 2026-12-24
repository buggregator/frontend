<script lang="ts" setup>
import { EditorLink, IconSvg } from '@/shared/ui'

// The file and the line of a dump, a link to the editor when one can be made.
defineProps<{ source: { text: string; href: string | null } }>()
</script>

<template>
  <EditorLink
    v-if="source.href"
    :href="source.href"
    class="vd-source"
    title="Open in the editor"
  >
    <IconSvg
      name="external"
      size="xs"
    />
    {{ source.text }}
  </EditorLink>
  <span v-else>{{ source.text }}</span>
</template>

<style lang="scss" scoped>
.vd-source {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  overflow-wrap: anywhere;

  &:hover {
    color: var(--link);
  }
}
</style>
