<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { pluginMark } from '../../lib'
import type { PluginFile } from '../../types'

// Whether a plugin works: an icon and a word, never the colour alone.
const props = defineProps<{ plugin: PluginFile }>()
const mark = computed(() => pluginMark(props.plugin))
</script>

<template>
  <span
    class="plugin-mark"
    :class="`plugin-mark--${mark.tone}`"
    data-test="plugin-mark"
  ><IconSvg
    :name="mark.icon"
    size="xs"
  />{{ mark.text }}</span>
</template>

<style lang="scss" scoped>
.plugin-mark {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

@each $tone in ok, warn, err {
  .plugin-mark--#{$tone} {
    color: var(--#{$tone});
  }
}

.plugin-mark--off {
  color: var(--text-3);
}
</style>
