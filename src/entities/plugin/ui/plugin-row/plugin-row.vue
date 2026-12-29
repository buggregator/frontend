<script lang="ts" setup>
import { computed } from 'vue'
import { SwitchField } from '@/shared/ui/fields'
import { pluginUse } from '../../lib'
import type { PluginFile } from '../../types'
import { PluginMark } from '../plugin-mark'

// One plugin in the list: on or off, its name, whether it works.
type Props = { plugin: PluginFile; selected?: boolean }
const props = defineProps<Props>()
const emit = defineEmits<{ open: []; toggle: [] }>()

const isOn = computed(() => props.plugin.state !== 'off')
</script>

<template>
  <div
    class="plugin-row"
    :class="{ 'plugin-row--selected': selected, 'plugin-row--off': !isOn }"
  >
    <SwitchField
      class="plugin-row__switch"
      hide-label
      small
      :label="`Enabled: ${plugin.name}`"
      :model-value="isOn"
      :title="isOn ? 'Turn off' : 'Turn on'"
      @update:model-value="emit('toggle')"
    />
    <button
      type="button"
      class="plugin-row__main"
      :aria-pressed="selected"
      :data-test="`plugin-row-${plugin.name}`"
      @click="emit('open')"
    >
      <code class="plugin-row__title">{{ plugin.name }}</code>
      <span class="plugin-row__sub">
        <PluginMark :plugin="plugin" />
        <span v-if="plugin.listen">port {{ plugin.listen.port }}</span>
        <span>{{ pluginUse(plugin) }}</span>
      </span>
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-list-row' as *;

@include rule-list-row('.plugin-row');

.plugin-row__title {
  @apply font-mono;

  font-size: 12.5px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.plugin-row .plugin-row__sub {
  padding-left: 0;
}
</style>
